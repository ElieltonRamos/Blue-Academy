import * as readline from 'readline';
import { Writable } from 'stream';
import * as mariadb from 'mariadb';
import * as bcrypt from 'bcryptjs';

const ROOT_EMAIL = 'root@blueacademy.local';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ask(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function askHidden(question: string): Promise<string> {
  let muted = false;

  const output = new Writable({
    write(chunk, encoding, callback) {
      if (!muted) process.stdout.write(chunk, encoding);
      callback();
    },
  });

  const rl = readline.createInterface({ input: process.stdin, output, terminal: true });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    muted = true;
  });
}

async function askValid(question: string, validate: (value: string) => string | null, hidden = false): Promise<string> {
  while (true) {
    const value = hidden ? await askHidden(question) : await ask(question);
    const error = validate(value);
    if (!error) return value;
    console.log(`   ❌ ${error}`);
  }
}

async function askPassword(): Promise<string> {
  while (true) {
    const password = await askValid(
      '   Senha (mínimo 8 caracteres): ',
      (value) => (value.length >= 8 ? null : 'A senha deve ter no mínimo 8 caracteres.'),
      true,
    );
    const confirmation = await askHidden('   Confirme a senha: ');

    if (password === confirmation) return password;
    console.log('   ❌ As senhas não conferem.');
  }
}

export async function runSeeds(config: mariadb.ConnectionConfig): Promise<void> {
  console.log('\n🌱 Rodando seeds...\n');

  const cnpj = (
    await askValid('   CNPJ (somente números): ', (value) =>
      value.replace(/\D/g, '').length === 14 ? null : 'O CNPJ deve ter 14 dígitos.',
    )
  ).replace(/\D/g, '');

  const companyName = await askValid('   Nome da empresa: ', (value) => (value ? null : 'Nome obrigatório.'));

  const companyEmail = await askValid('   E-mail da empresa: ', (value) => (EMAIL_REGEX.test(value) ? null : 'E-mail inválido.'));

  const companyPhone = (
    await askValid('   Telefone da empresa (DDD + número): ', (value) => {
      const len = value.replace(/\D/g, '').length;
      return len === 10 || len === 11 ? null : 'O telefone deve ter 10 ou 11 dígitos.';
    })
  ).replace(/\D/g, '');

  const licenseKey = await askValid('   Chave de licença: ', (value) => (value ? null : 'Chave de licença obrigatória.'));

  console.log('\n   Segundo usuário (admin):');
  const adminName = await askValid('   Nome: ', (value) => (value ? null : 'Nome obrigatório.'));
  const adminEmail = (
    await askValid('   E-mail: ', (value) => {
      if (!EMAIL_REGEX.test(value)) return 'E-mail inválido.';
      if (value.toLowerCase() === ROOT_EMAIL) return `O e-mail "${ROOT_EMAIL}" já existe.`;
      return null;
    })
  ).toLowerCase();
  const adminPassword = await askPassword();

  console.log('');

  const conn = await mariadb.createConnection(config);

  try {
    console.log('   ⏳ Executando: company-seed');
    await conn.query(
      `INSERT INTO companies (
        id, name, cnpj, license_key, license_token, email, phone,
        zip_code, street, number, district, city, state, updated_at
      ) VALUES (
        1, ?, ?, ?, NULL, ?, ?,
        '', '', '', '', '', '', NOW(3)
      ) ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        cnpj = VALUES(cnpj),
        license_key = VALUES(license_key),
        license_token = NULL,
        email = VALUES(email),
        phone = VALUES(phone),
        updated_at = NOW(3)`,
      [companyName, cnpj, licenseKey, companyEmail, companyPhone],
    );
    console.log('   ✅ Concluído: company-seed');

    console.log('   ⏳ Executando: user-seed');
    const upsertUser = (name: string, email: string, passwordHash: string) =>
      conn.query(
        `INSERT INTO users (name, email, password_hash, role, active)
        VALUES (?, ?, ?, 'ADMIN', true)
        ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          password_hash = VALUES(password_hash),
          role = 'ADMIN',
          active = true`,
        [name, email, passwordHash],
      );

    await upsertUser('root', ROOT_EMAIL, await bcrypt.hash('impostoeroubo', 10));
    await upsertUser(adminName, adminEmail, await bcrypt.hash(adminPassword, 10));
    console.log('   ✅ Concluído: user-seed');
  } finally {
    await conn.end();
  }

  console.log('');
}
