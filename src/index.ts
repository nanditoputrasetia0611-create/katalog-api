
import { Hono } from 'hono'
import { db } from './db'
import { products as productsTable } from './db/schema'
import { eq, gt, like } from 'drizzle-orm'

const app = new Hono()

// GET semua produk
app.get('/products', async (c) => {
  const result = await db.select().from(productsTable)

  return c.json(result)
})

// GET produk dengan stok tersedia
app.get('/products/available', async (c) => {
  const result = await db
    .select()
    .from(productsTable)
    .where(gt(productsTable.stok, 0))

  return c.json(result)
})

// GET ringkasan produk
app.get('/products/summary', async (c) => {
  const products = await db.select().from(productsTable)

  const totalProduk = products.length

  const totalStok = products.reduce((total, p) => {
    return total + (p.stok ?? 0)
  }, 0)

  return c.json({
    totalProduk,
    totalStok
  })
})

// GET produk berdasarkan ID
app.get('/products/:id', async (c) => {
  const id = Number(c.req.param('id'))

  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ message: 'ID tidak valid' }, 400)
  }

  const [product] = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.id, id))

  if (!product) {
    return c.json({ message: 'Produk tidak ditemukan' }, 404)
  }

  return c.json(product)
})

// GET pencarian produk
app.get('/search', async (c) => {
  const nama = c.req.query('nama')?.trim() || ''

  const result = await db
    .select()
    .from(productsTable)
    .where(like(productsTable.nama, `%${nama}%`))

  return c.json(result)
})

// POST tambah produk
app.post('/products', async (c) => {
  const body = await c.req.json()

  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    return c.json({ message: 'Data produk tidak valid' }, 400)
  }

  if (
    typeof body.nama !== 'string' ||
    body.nama.trim() === '' ||
    typeof body.harga !== 'number' ||
    !Number.isFinite(body.harga) ||
    body.harga < 0 ||
    !Number.isInteger(body.stok) ||
    body.stok < 0
  ) {
    return c.json({ message: 'Data produk tidak valid' }, 400)
  }

  const inserted = await db
    .insert(productsTable)
    .values({
      nama: body.nama.trim(),
      harga: body.harga,
      stok: body.stok
    })
    .$returningId()

  const [newProduct] = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.id, inserted[0].id))

  return c.json(newProduct, 201)
})

// PUT update produk
app.put('/products/:id', async (c) => {
  const id = Number(c.req.param('id'))

  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ message: 'ID tidak valid' }, 400)
  }

  const [existingProduct] = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.id, id))

  if (!existingProduct) {
    return c.json({ message: 'Produk tidak ditemukan' }, 404)
  }

  const body = await c.req.json()

  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).length === 0 ||
    Object.keys(body).some(
      (key) => !['nama', 'harga', 'stok'].includes(key)
    ) ||
    (body.nama !== undefined &&
      (typeof body.nama !== 'string' || !body.nama.trim())) ||
    (body.harga !== undefined &&
      (typeof body.harga !== 'number' ||
        !Number.isFinite(body.harga) ||
        body.harga < 0)) ||
    (body.stok !== undefined &&
      (!Number.isInteger(body.stok) || body.stok < 0))
  ) {
    return c.json({ message: 'Data tidak valid' }, 400)
  }

  await db
    .update(productsTable)
    .set({
      ...body,
      nama: body.nama?.trim()
    })
    .where(eq(productsTable.id, id))

  const [updatedProduct] = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.id, id))

  return c.json(updatedProduct)
})

// DELETE hapus produk
app.delete('/products/:id', async (c) => {
  const id = Number(c.req.param('id'))

  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ message: 'ID tidak valid' }, 400)
  }

  const [product] = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.id, id))

  if (!product) {
    return c.json({ message: 'Produk tidak ditemukan' }, 404)
  }

  await db
    .delete(productsTable)
    .where(eq(productsTable.id, id))

  return c.json({ message: 'Produk berhasil dihapus' })
})

// Halaman HTML katalog
app.get('/', (c) => {
  return c.html(`
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Katalog Barang</title>

      <style>
        body {
          font-family: Arial, sans-serif;
          max-width: 600px;
          margin: 50px auto;
          padding: 20px;
          background: #f4f4f4;
        }

        .container {
          background: white;
          padding: 25px;
          border-radius: 10px;
        }

        input {
          padding: 10px;
          width: 65%;
          box-sizing: border-box;
        }

        button {
          padding: 10px 15px;
          cursor: pointer;
        }

        .product {
          padding: 12px;
          margin-top: 10px;
          background: #f0f0f0;
          border-radius: 6px;
        }
      </style>
    </head>

    <body>
      <div class="container">
        <h2>Katalog Barang</h2>

        <form id="searchForm">
          <input
            type="text"
            id="nama"
            placeholder="Cari nama barang..."
          >
          <button type="submit">Search</button>
        </form>

        <div id="results"></div>
      </div>

      <script>
        const form = document.getElementById('searchForm');
        const input = document.getElementById('nama');
        const results = document.getElementById('results');

        form.addEventListener('submit', async (event) => {
          event.preventDefault();

          const nama = input.value.trim();

          if (!nama) {
            results.textContent = 'Masukkan nama barang terlebih dahulu.';
            return;
          }

          results.textContent = 'Mencari barang...';

          try {
            const response = await fetch(
              '/search?nama=' + encodeURIComponent(nama)
            );

            const products = await response.json();

            results.innerHTML = '';

            if (products.length === 0) {
              results.textContent = 'Barang tidak ditemukan.';
              return;
            }

            products.forEach((product) => {
              const item = document.createElement('div');
              item.className = 'product';

              const name = document.createElement('strong');
              name.textContent = product.nama;

              const detail = document.createElement('p');
              detail.textContent =
                'Harga: Rp' + product.harga +
                ' | Stok: ' + product.stok;

              item.appendChild(name);
              item.appendChild(detail);
              results.appendChild(item);
            });

          } catch (error) {
            results.textContent = 'Terjadi kesalahan saat mencari barang.';
          }
        });
      </script>
    </body>
    </html>
  `)
})

export default app
