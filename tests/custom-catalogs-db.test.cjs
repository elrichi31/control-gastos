const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { PGlite } = require('@electric-sql/pglite')
const sql = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261021_custom_catalogs.sql'), 'utf8')
const ana = '11111111-1111-4111-8111-111111111111', beto = '22222222-2222-4222-8222-222222222222'

// Mismas tablas, tipos y claves que producción (incluida la secuencia de categoria atrasada y las cascadas).
async function setup() {
  const db = new PGlite()
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
    INSERT INTO auth.users VALUES ('${ana}'), ('${beto}');
    CREATE TABLE categoria(id serial PRIMARY KEY, nombre varchar NOT NULL UNIQUE);
    CREATE TABLE metodo_pago(id serial PRIMARY KEY, nombre varchar NOT NULL UNIQUE);
    INSERT INTO categoria(nombre) VALUES ('Salud'), ('Transporte'), ('Otros');
    INSERT INTO categoria(id, nombre) VALUES (4, 'Alimentacion'), (5, 'Suscripciones');
    INSERT INTO metodo_pago(nombre) VALUES ('Tarjeta de crédito'), ('Efectivo');
    CREATE TABLE gasto(id serial PRIMARY KEY, user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, descripcion text, categoria_id integer NOT NULL REFERENCES categoria(id), metodo_pago_id integer NOT NULL REFERENCES metodo_pago(id));
    CREATE TABLE gasto_recurrente(id serial PRIMARY KEY, user_id text NOT NULL, categoria_id bigint NOT NULL REFERENCES categoria(id) ON DELETE CASCADE, metodo_pago_id bigint NOT NULL REFERENCES metodo_pago(id) ON DELETE CASCADE);
    CREATE TABLE presupuesto_mensual(id serial PRIMARY KEY, user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE);
    CREATE TABLE presupuesto_categoria(id serial PRIMARY KEY, user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE, presupuesto_mensual_id integer REFERENCES presupuesto_mensual(id) ON DELETE CASCADE, categoria_id integer NOT NULL REFERENCES categoria(id), total_categoria numeric, cantidad_gastos integer);
    CREATE TABLE movimiento_presupuesto(id serial PRIMARY KEY, user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, presupuesto_categoria_id integer REFERENCES presupuesto_categoria(id) ON DELETE CASCADE, metodo_pago_id integer NOT NULL REFERENCES metodo_pago(id), monto numeric);
    CREATE TABLE correo_consumo(id serial PRIMARY KEY, user_id text NOT NULL, categoria_id bigint, metodo_pago_id bigint);
    INSERT INTO gasto(user_id, descripcion, categoria_id, metodo_pago_id) VALUES ('${ana}', 'Histórico', 4, 1);
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
  `)
  return db
}
const add = async (db, table, name, user) => (await db.query(`INSERT INTO ${table}(nombre, user_id) VALUES ($1, $2) RETURNING id`, [name, user])).rows[0].id
const remove = async (db, user, kind, id, to = null) => (await db.query('SELECT delete_catalog_item($1, $2, $3, $4) AS r', [user, kind, id, to])).rows[0].r
const one = async (db, query) => (await db.query(query)).rows[0]

test('la migración conserva lo existente, se puede repetir y permite crear propias sin chocar con la secuencia', async () => {
  const db = await setup()
  try {
    const before = (await db.query('SELECT * FROM gasto')).rows
    await db.exec(sql)
    const pets = await add(db, 'categoria', 'Mascotas', ana)
    assert.equal(pets, 6, 'el id sigue al mayor existente')
    await db.exec(sql)
    assert.deepEqual((await db.query('SELECT * FROM gasto')).rows, before)
    assert.equal((await one(db, 'SELECT count(*)::int n FROM categoria WHERE user_id IS NULL')).n, 5)
    assert.ok(await add(db, 'categoria', 'Mascotas', beto), 'otra persona puede usar el mismo nombre')
    await assert.rejects(add(db, 'categoria', 'MASCOTAS', ana), error => error.code === '23505')
    await assert.rejects(add(db, 'categoria', 'salud', null), error => error.code === '23505')
  } finally { await db.close() }
})

test('nadie puede usar la categoría ni el método de otra persona, en ninguna tabla', async () => {
  const db = await setup()
  try {
    await db.exec(sql)
    const cat = await add(db, 'categoria', 'Mascotas', ana), pay = await add(db, 'metodo_pago', 'Visa', ana)
    const foreign = error => error.code === '23503'
    await db.exec(`INSERT INTO gasto(user_id, categoria_id, metodo_pago_id) VALUES ('${ana}', ${cat}, ${pay}), ('${beto}', 1, 1)`)
    await db.exec(`INSERT INTO gasto_recurrente(user_id, categoria_id, metodo_pago_id) VALUES ('${ana}', ${cat}, ${pay})`)
    await assert.rejects(db.exec(`INSERT INTO gasto(user_id, categoria_id, metodo_pago_id) VALUES ('${beto}', ${cat}, 1)`), foreign)
    await assert.rejects(db.exec(`INSERT INTO gasto(user_id, categoria_id, metodo_pago_id) VALUES ('${beto}', 1, ${pay})`), foreign)
    await assert.rejects(db.exec(`UPDATE gasto SET categoria_id = ${cat} WHERE user_id = '${beto}'`), foreign)
    await assert.rejects(db.exec(`INSERT INTO gasto_recurrente(user_id, categoria_id, metodo_pago_id) VALUES ('${beto}', ${cat}, 1)`), foreign)
    await assert.rejects(db.exec(`INSERT INTO presupuesto_categoria(user_id, categoria_id) VALUES ('${beto}', ${cat})`), foreign)
    await assert.rejects(db.exec(`INSERT INTO movimiento_presupuesto(user_id, metodo_pago_id) VALUES ('${beto}', ${pay})`), foreign)
  } finally { await db.close() }
})

test('eliminar una categoría en uso avisa, no borra nada y con destino mueve todos sus datos', async () => {
  const db = await setup()
  try {
    await db.exec(sql)
    const cat = await add(db, 'categoria', 'Mascotas', ana), foreign = await add(db, 'categoria', 'Ajena', beto)
    await db.exec(`
      INSERT INTO gasto(user_id, categoria_id, metodo_pago_id) VALUES ('${ana}', ${cat}, 1);
      INSERT INTO gasto_recurrente(user_id, categoria_id, metodo_pago_id) VALUES ('${ana}', ${cat}, 1);
      INSERT INTO correo_consumo(user_id, categoria_id) VALUES ('${ana}', ${cat});
      INSERT INTO presupuesto_mensual(user_id) VALUES ('${ana}'), ('${ana}');
      INSERT INTO presupuesto_categoria(user_id, presupuesto_mensual_id, categoria_id) VALUES ('${ana}', 1, ${cat}), ('${ana}', 1, 1), ('${ana}', 2, ${cat});
      INSERT INTO movimiento_presupuesto(user_id, presupuesto_categoria_id, metodo_pago_id, monto) VALUES ('${ana}', 1, 1, 30), ('${ana}', 2, 1, 50), ('${ana}', 3, 1, 20);`)
    assert.deepEqual(await remove(db, ana, 'categoria', cat), { estado: 'en_uso', gastos: 1, recurrentes: 1, presupuestos: 2 })
    assert.equal((await remove(db, ana, 'categoria', cat, foreign)).estado, 'destino_invalido')
    assert.equal((await remove(db, ana, 'categoria', cat, cat)).estado, 'destino_invalido')
    assert.equal((await remove(db, beto, 'categoria', cat, 1)).estado, 'no_encontrado')
    assert.equal((await remove(db, ana, 'categoria', 1, 2)).estado, 'no_encontrado', 'las compartidas no se pueden eliminar')
    assert.equal((await one(db, `SELECT count(*)::int n FROM gasto WHERE categoria_id = ${cat}`)).n, 1)

    assert.equal((await remove(db, ana, 'categoria', cat, 1)).estado, 'eliminado')
    assert.equal((await one(db, 'SELECT count(*)::int n FROM gasto')).n, 2)
    assert.equal((await one(db, 'SELECT count(*)::int n FROM gasto_recurrente WHERE categoria_id = 1')).n, 1, 'el recurrente no cae en cascada')
    assert.equal(Number((await one(db, 'SELECT categoria_id FROM correo_consumo')).categoria_id), 1)
    // Enero ya presupuestaba Salud: se juntan (30 + 50). Febrero solo cambia de categoría.
    assert.deepEqual((await db.query('SELECT presupuesto_mensual_id AS mes, categoria_id AS cat, (SELECT sum(monto)::int FROM movimiento_presupuesto m WHERE m.presupuesto_categoria_id = p.id) AS total FROM presupuesto_categoria p ORDER BY 1')).rows,
      [{ mes: 1, cat: 1, total: 80 }, { mes: 2, cat: 1, total: 20 }])
    assert.equal((await one(db, `SELECT count(*)::int n FROM categoria WHERE id = ${cat}`)).n, 0)
  } finally { await db.close() }
})

test('eliminar un método de pago mueve sus datos; sin uso se elimina directo', async () => {
  const db = await setup()
  try {
    await db.exec(sql)
    const unused = await add(db, 'metodo_pago', 'Amex', ana), pay = await add(db, 'metodo_pago', 'Visa', ana)
    assert.equal((await remove(db, ana, 'metodo_pago', unused)).estado, 'eliminado')
    await db.exec(`INSERT INTO gasto(user_id, categoria_id, metodo_pago_id) VALUES ('${ana}', 1, ${pay}); INSERT INTO gasto_recurrente(user_id, categoria_id, metodo_pago_id) VALUES ('${ana}', 1, ${pay}); INSERT INTO movimiento_presupuesto(user_id, metodo_pago_id) VALUES ('${ana}', ${pay});`)
    assert.deepEqual(await remove(db, ana, 'metodo_pago', pay), { estado: 'en_uso', gastos: 1, recurrentes: 1, presupuestos: 1 })
    assert.equal((await remove(db, ana, 'metodo_pago', pay, 2)).estado, 'eliminado')
    for (const table of ['gasto', 'gasto_recurrente', 'movimiento_presupuesto']) assert.equal((await one(db, `SELECT count(*)::int n FROM ${table} WHERE metodo_pago_id = 2`)).n, 1, table)
    await assert.rejects(remove(db, ana, 'gasto', 1), error => error.code === '22023')
  } finally { await db.close() }
})

test('borrar una cuenta se lleva sus categorías; la función solo la ejecuta el servidor', async () => {
  const db = await setup()
  try {
    await db.exec(sql)
    const cat = await add(db, 'categoria', 'Mascotas', ana)
    await db.exec(`INSERT INTO gasto(user_id, categoria_id, metodo_pago_id) VALUES ('${ana}', ${cat}, 1); INSERT INTO presupuesto_mensual(user_id) VALUES ('${ana}'); INSERT INTO presupuesto_categoria(user_id, presupuesto_mensual_id, categoria_id) VALUES ('${ana}', 1, ${cat});`)
    await db.exec(`DELETE FROM auth.users WHERE id = '${ana}'`)
    assert.deepEqual(await one(db, 'SELECT (SELECT count(*)::int FROM gasto) g, (SELECT count(*)::int FROM categoria) c'), { g: 0, c: 5 })
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`SET ROLE ${role}`)
      await assert.rejects(remove(db, ana, 'categoria', 1), /permission denied/)
      await db.exec('RESET ROLE')
    }
    await db.exec('SET ROLE service_role')
    assert.ok(await add(db, 'categoria', 'Viajes', beto), 'el servidor puede crear')
    assert.equal((await remove(db, beto, 'categoria', 1)).estado, 'no_encontrado')
  } finally { await db.close() }
})
