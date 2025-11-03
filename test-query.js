import mysql from 'mysql2/promise';
import * as dotenv from 'dotenv';
import { readFileSync } from 'fs';

const envConfig = dotenv.parse(readFileSync('.env'));

const connection = await mysql.createConnection({
  host: envConfig.DB_HOST,
  port: parseInt(envConfig.DB_PORT),
  user: envConfig.DB_USER,
  password: envConfig.DB_PASSWORD,
  database: envConfig.DB_NAME,
});

console.log('\n=== Structure of tenant_bots table ===');
const [structure] = await connection.execute('DESCRIBE tenant_bots');
console.log(JSON.stringify(structure, null, 2));

console.log('\n=== Total Records by Table ===');
const [tables] = await connection.execute('SHOW TABLES');
for (const table of tables.slice(0, 8)) {
  const tableName = table[`Tables_in_${envConfig.DB_NAME}`];
  const [count] = await connection.execute(`SELECT COUNT(*) as count FROM ${tableName}`);
  console.log(`${tableName}: ${count[0].count} records`);
}

console.log('\n=== Available Roles ===');
const [roles] = await connection.execute('SELECT * FROM roles');
console.log(JSON.stringify(roles, null, 2));

await connection.end();
