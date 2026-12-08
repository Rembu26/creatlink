import dotenv from 'dotenv';
import {PrismaPg} from "@prisma/adapter-pg";
import {PrismaClient} from "../../generated/prisma/client";

dotenv.config();

//get the database URl
const connection = process.env.DATABASE_URL;

if (!connection) {
    throw new Error("DATABASE_URL is not defined in the environment variables.");
}

//Create PostgreSQL adapter
const adapter = new PrismaPg({ 
    connectionString: connection 
});

//Create Prisma Client
const prisma = new PrismaClient({
    adapter: adapter
});

export default prisma;