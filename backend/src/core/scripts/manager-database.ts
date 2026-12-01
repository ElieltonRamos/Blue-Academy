#!/usr/bin/env node

import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';
import * as mariadb from 'mariadb';
import { dumpDatabase } from './database-dump';
import { runSeeds } from './database-seed';

// ============================================
// CONFIGURAÇÃO DO BANCO
// ============================================

const dbConfig = {
  host: (process.env.DATABASE_HOST || 'localhost').replace('localhost', '127.0.0.1'),
  user: process.env.DATABASE_USER || 'root',
  password: process.env.DATABASE_PASSWORD || 'password',
  database: process.env.DATABASE_NAME || 'db_blue_academy',
  port: Number(process.env.DATABASE_PORT) || 3306,
  allowPublicKeyRetrieval: true,
};

// ============================================
// DETECÇÃO AUTOMÁTICA DE CAMINHOS
// ============================================

function findMigrationsDir(startDir: string): string | null {
  const searchPatterns = [
    ['migrations'],
    ['dist', 'prisma', 'migrations'],
    ['build', 'prisma', 'migrations'],
    ['prisma', 'migrations'],
  ];

  for (const pattern of searchPatterns) {
    const testPath = path.join(startDir, ...pattern);
    if (fs.existsSync(testPath) && fs.statSync(testPath).isDirectory()) {
      return testPath;
    }
  }

  return null;
}

const EXECUTION_DIR = process.cwd();
const migrationsDir = findMigrationsDir(EXECUTION_DIR);

console.log('🔍 Caminhos detectados:');
console.log(`   Diretório de execução: ${EXECUTION_DIR}`);
console.log(`   Migrations: ${migrationsDir || '❌ Não encontrado'}`);
console.log('');

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

async function ensureDatabaseExists(): Promise<void> {
  const { database: _database, ...serverConfig } = dbConfig;
  const conn = await mariadb.createConnection(serverConfig);

  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\``);
    console.log(`✅ Banco '${dbConfig.database}' verificado/criado`);
  } finally {
    await conn.end();
  }
}

async function ensureMigrationsTable(conn: mariadb.Connection): Promise<void> {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS _prisma_migrations (
      id VARCHAR(36) PRIMARY KEY,
      checksum VARCHAR(64) NOT NULL,
      finished_at DATETIME,
      migration_name VARCHAR(255) NOT NULL,
      logs TEXT,
      rolled_back_at DATETIME,
      started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      applied_steps_count INT UNSIGNED NOT NULL DEFAULT 0
    )
  `);
}

// Só conta migrations concluídas: uma que falhou no meio fica sem finished_at
// e precisa ser executada de novo.
async function getExecutedMigrations(conn: mariadb.Connection): Promise<string[]> {
  const rows = await conn.query<{ migration_name: string }[]>(
    `SELECT migration_name FROM _prisma_migrations
     WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
     ORDER BY started_at`,
  );
  return rows.map((row) => row.migration_name);
}

function getMigrationFolders(): string[] {
  if (!migrationsDir || !fs.existsSync(migrationsDir)) {
    return [];
  }

  return fs
    .readdirSync(migrationsDir)
    .filter((name) => {
      const fullPath = path.join(migrationsDir, name);
      return fs.statSync(fullPath).isDirectory() && fs.existsSync(path.join(fullPath, 'migration.sql'));
    })
    .sort();
}

async function hasTables(): Promise<boolean> {
  const conn = await mariadb.createConnection({
    host: dbConfig.host,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    port: dbConfig.port,
  });

  try {
    const rows = await conn.query<{ total: bigint | number }[]>(
      'SELECT COUNT(*) AS total FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?',
      [dbConfig.database],
    );
    return Number(rows[0].total) > 0;
  } finally {
    await conn.end();
  }
}

// ============================================
// CRIAR BANCO
// ============================================

async function createDatabase(): Promise<void> {
  console.log('\n📦 Criando banco de dados...\n');
  await ensureDatabaseExists();

  const conn = await mariadb.createConnection({
    host: dbConfig.host,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    port: dbConfig.port,
  });

  try {
    await conn.query('SELECT 1');
    console.log('✅ Conexão testada com sucesso!\n');
  } finally {
    await conn.end();
  }
}

// ============================================
// OPERAÇÕES DE MIGRATIONS
// ============================================

async function runMigrations(): Promise<void> {
  console.log('\n📦 Rodando migrations...\n');

  if (!migrationsDir) {
    console.log('❌ Pasta de migrations não encontrada.\n');
    return;
  }

  const conn = await mariadb.createConnection({ ...dbConfig, multipleStatements: true });

  try {
    await ensureMigrationsTable(conn);

    const executedMigrations = await getExecutedMigrations(conn);
    const allMigrations = getMigrationFolders();
    const pendingMigrations = allMigrations.filter((m) => !executedMigrations.includes(m));

    if (pendingMigrations.length === 0) {
      console.log('✅ Todas as migrations já foram executadas.\n');
      return;
    }

    console.log(`📋 ${pendingMigrations.length} migrations pendentes:\n`);

    for (const migrationName of pendingMigrations) {
      const sqlPath = path.join(migrationsDir, migrationName, 'migration.sql');
      const sqlContent = fs.readFileSync(sqlPath, 'utf-8');

      console.log(`   ⏳ Executando: ${migrationName}`);

      const migrationId = crypto.randomUUID();
      const checksum = crypto.createHash('sha256').update(sqlContent).digest('hex');

      await conn.query(
        `INSERT INTO _prisma_migrations (id, checksum, migration_name, started_at, applied_steps_count)
         VALUES (?, ?, ?, NOW(), 0)`,
        [migrationId, checksum, migrationName],
      );

      try {
        await conn.query(sqlContent);

        await conn.query(`UPDATE _prisma_migrations SET finished_at = NOW(), applied_steps_count = 1 WHERE id = ?`, [
          migrationId,
        ]);

        console.log(`   ✅ Concluída: ${migrationName}`);
      } catch (err) {
        await conn.query(`UPDATE _prisma_migrations SET logs = ? WHERE id = ?`, [
          err instanceof Error ? err.message : String(err),
          migrationId,
        ]);
        throw err;
      }
    }

    console.log(`\n✅ ${pendingMigrations.length} migrations executadas com sucesso!\n`);
  } finally {
    await conn.end();
  }
}

// ============================================
// OPERAÇÕES DE RESET
// ============================================

async function dropAllTables(): Promise<void> {
  const conn = await mariadb.createConnection({
    host: dbConfig.host,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    port: dbConfig.port,
  });

  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');

    const tables = await conn.query<{ Tables_in_database: string }[]>(
      `SELECT TABLE_NAME as Tables_in_database FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?`,
      [dbConfig.database],
    );

    for (const row of tables) {
      const tableName = row.Tables_in_database;
      console.log(`   🗑️  Removendo tabela: ${tableName}`);
      await conn.query(`DROP TABLE IF EXISTS \`${tableName}\``);
    }

    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  } finally {
    await conn.end();
  }
}

// Backup de segurança antes de operações destrutivas (reset e restore).
// Se o banco não tem tabelas, não há o que salvar. Se o backup falhar, a operação é interrompida.
async function backupBeforeDestructive(): Promise<void> {
  if (!(await hasTables())) return;
  console.log('🛟 Backup de segurança antes da operação...');
  await execBackup();
}

async function resetDatabase(): Promise<void> {
  if (!migrationsDir) {
    console.log('❌ Pasta de migrations não encontrada. Reset cancelado, nada foi removido.\n');
    return;
  }

  console.log('\n🔴 RESETANDO banco de dados...\n');

  await ensureDatabaseExists();
  await backupBeforeDestructive();

  console.log('📋 Removendo tabelas existentes...\n');
  await dropAllTables();

  await runMigrations();
  await runSeeds(dbConfig);

  console.log('✅ Banco resetado com sucesso!\n');
}

// ============================================
// STATUS
// ============================================

async function showStatus(): Promise<void> {
  console.log('\n📊 Status do banco de dados:\n');

  let conn: mariadb.Connection | undefined;

  try {
    conn = await mariadb.createConnection({
      host: dbConfig.host,
      user: dbConfig.user,
      password: dbConfig.password,
      database: dbConfig.database,
      port: dbConfig.port,
    });

    await ensureMigrationsTable(conn);

    const executedMigrations = await getExecutedMigrations(conn);
    const allMigrations = getMigrationFolders();
    const pendingMigrations = allMigrations.filter((m) => !executedMigrations.includes(m));

    console.log('🔹 Conexão:');
    console.log(`   ✅ Online: ${dbConfig.database}@${dbConfig.host}:${dbConfig.port}`);

    console.log('\n🔹 Migrations:');
    console.log(`   ✅ Executadas: ${executedMigrations.length}`);
    console.log(`   ⏳ Pendentes: ${pendingMigrations.length}`);

    if (executedMigrations.length > 0) {
      console.log('\n   Últimas executadas:');
      executedMigrations.slice(-5).forEach((m) => console.log(`      - ${m}`));
    }

    if (pendingMigrations.length > 0) {
      console.log('\n   Pendentes:');
      pendingMigrations.forEach((m) => console.log(`      - ${m}`));
    }
  } catch (err) {
    console.log('🔹 Conexão:');
    console.log(`   ❌ Erro: ${err instanceof Error ? err.message : err}`);
  } finally {
    await conn?.end().catch(() => undefined);
  }

  console.log('');
}

// ============================================
// BACKUP E RESTORE
// ============================================

function getBackupDir(): string {
  return path.join(EXECUTION_DIR, 'backups');
}

function manageBackupFiles(backupDir: string, maxBackups: number = 5): void {
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const allBackups = fs
    .readdirSync(backupDir)
    .filter((file) => file.endsWith('.sql') && file.startsWith('backup-'))
    .sort();

  const toDelete = allBackups.slice(0, -maxBackups);
  toDelete.forEach((file) => {
    const filePath = path.join(backupDir, file);
    fs.unlinkSync(filePath);
    console.log(`   🗑️  Backup antigo removido: ${file}`);
  });
}

async function execBackup(): Promise<void> {
  console.log('\n💾 Iniciando backup do banco de dados...\n');

  const backupDir = getBackupDir();
  const timestamp = new Date().toISOString().replace(/:/g, '-').slice(0, 19);
  const backupFile = path.join(backupDir, `backup-${timestamp}.sql`);

  fs.mkdirSync(backupDir, { recursive: true });

  try {
    await dumpDatabase(dbConfig, backupFile);
    const stats = fs.statSync(backupFile);
    const sizeMB = (stats.size / 1024 / 1024).toFixed(2);

    // Só remove os antigos depois que o novo backup foi gerado com sucesso
    manageBackupFiles(backupDir, 5);

    console.log(`   ✅ Backup concluído!`);
    console.log(`   📁 Arquivo: ${backupFile}`);
    console.log(`   📊 Tamanho: ${sizeMB} MB\n`);
  } catch (err) {
    console.log(`   ❌ Erro no backup: ${err instanceof Error ? err.message : err}\n`);
    throw err;
  }
}

async function* readSqlStatements(file: string): AsyncGenerator<string> {
  let buffer = '';
  let quote: string | null = null;
  let escaped = false;
  let lineComment = false;

  for await (const chunk of fs.createReadStream(file, { encoding: 'utf-8' })) {
    for (const char of chunk as string) {
      if (lineComment) {
        if (char === '\n') lineComment = false;
        continue;
      }

      if (quote) {
        buffer += char;
        if (escaped) {
          escaped = false;
        } else if (char === '\\' && quote !== '`') {
          escaped = true;
        } else if (char === quote) {
          quote = null;
        }
        continue;
      }

      if (char === "'" || char === '"' || char === '`') {
        quote = char;
        buffer += char;
      } else if (char === '-' && buffer.endsWith('-')) {
        buffer = buffer.slice(0, -1);
        lineComment = true;
      } else if (char === ';') {
        const statement = buffer.trim();
        buffer = '';
        if (statement) yield statement;
      } else {
        buffer += char;
      }
    }
  }

  const rest = buffer.trim();
  if (rest) yield rest;
}

async function restoreBackup(): Promise<void> {
  console.log('\n🔄 Restaurando backup...\n');

  const backupFile = path.join(EXECUTION_DIR, 'backup.sql');

  if (!fs.existsSync(backupFile)) {
    console.log('   ❌ Arquivo backup.sql não encontrado na raiz.\n');
    console.log('   📍 Esperado em: ' + backupFile);
    console.log('   💡 Coloque o arquivo backup.sql na pasta raiz e tente novamente.\n');
    return;
  }

  const stats = fs.statSync(backupFile);
  const sizeMB = (stats.size / 1024 / 1024).toFixed(2);
  console.log(`   📁 Arquivo encontrado: ${backupFile}`);
  console.log(`   📊 Tamanho: ${sizeMB} MB\n`);

  await backupBeforeDestructive();

  console.log('📋 Removendo tabelas existentes...\n');
  await dropAllTables();

  const conn = await mariadb.createConnection(dbConfig);

  try {
    let count = 0;
    for await (const statement of readSqlStatements(backupFile)) {
      await conn.query(statement);
      count++;
    }
    console.log(`   ✅ Backup restaurado com sucesso! (${count} statements)\n`);
  } catch (err) {
    console.log(`   ❌ Erro na restauração: ${err instanceof Error ? err.message : err}\n`);
    throw err;
  } finally {
    await conn.end().catch(() => undefined);
  }
}

// ============================================
// MENU INTERATIVO
// ============================================

function showMenu(): void {
  console.log('\n╔════════════════════════════════════════════╗');
  console.log('║   🗄️  GERENCIADOR DE BANCO - BLUE ACADEMY  ║');
  console.log('╠════════════════════════════════════════════╣');
  console.log('║  1 - Criar banco de dados                  ║');
  console.log('║  2 - Rodar migrations                      ║');
  console.log('║  3 - Rodar seeds                           ║');
  console.log('║  4 - Resetar banco (drop + migrate)        ║');
  console.log('║  5 - Ver status                            ║');
  console.log('║  6 - Fazer backup                          ║');
  console.log('║  7 - Restaurar backup (backup.sql)         ║');
  console.log('║  8 - Sair                                  ║');
  console.log('╚════════════════════════════════════════════╝\n');
}

async function promptUser(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main(): Promise<void> {
  console.log('\n🚀 Blue Academy - Gerenciador de Banco de Dados\n');
  console.log(`📍 Banco: ${dbConfig.database}@${dbConfig.host}:${dbConfig.port}`);

  while (true) {
    showMenu();
    const choice = await promptUser('Escolha uma opção: ');

    try {
      switch (choice) {
        case '1':
          await createDatabase();
          break;
        case '2':
          await runMigrations();
          break;
        case '3':
          await runSeeds(dbConfig);
          break;
        case '4': {
          const confirm = await promptUser('⚠️  ATENÇÃO: Isso vai DELETAR todos os dados! Confirma? (sim/não): ');
          if (confirm.toLowerCase() === 'sim') {
            await resetDatabase();
          } else {
            console.log('❌ Operação cancelada.\n');
          }
          break;
        }
        case '5':
          await showStatus();
          break;
        case '6':
          await execBackup();
          break;
        case '7': {
          const confirmRestore = await promptUser('⚠️  ATENÇÃO: Isso vai SOBRESCREVER os dados atuais! Confirma? (sim/não): ');
          if (confirmRestore.toLowerCase() === 'sim') {
            await restoreBackup();
          } else {
            console.log('❌ Operação cancelada.\n');
          }
          break;
        }
        case '8':
          console.log('\n👋 Até logo!\n');
          process.exit(0);
          break;
        default:
          console.log('\n❌ Opção inválida! Escolha de 1 a 8.\n');
      }
    } catch (err) {
      console.error('\n❌ Erro:', err instanceof Error ? err.message : err);
      console.log('');
    }
  }
}

// ============================================
// EXECUÇÃO
// ============================================

main().catch((err) => {
  console.error('❌ Erro fatal:', err);
  process.exit(1);
});
