import {
  mysqlTable,
  int,
  varchar,
} from "drizzle-orm/mysql-core";

export const products = mysqlTable("products", {
  id: int("id").autoincrement().primaryKey(),
  nama: varchar("nama", { length: 120 }).notNull(),
  harga: int("harga").notNull(),
  stok: int("stok").default(0),
});