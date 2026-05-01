import { PrismaClient } from '@prisma/client'
import { PrismaLibSql } from '@prisma/adapter-libsql'

// Prisma 7: PrismaLibSql is a factory that takes config, not a client
const adapter = new PrismaLibSql({
  url: 'file:dev.db',
})

const prisma = new PrismaClient({ adapter })

export default prisma
