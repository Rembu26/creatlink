import {Pool} from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// Create a new instance of the Pool class with the database configuration
const pool = new Pool({
  host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
});

//check the connection to the database
pool.on('connect', () => {
  console.log('Connected to the database');
});

//check for errors
pool.on('error', (err) => {
  console.error('Error connecting to the database', err);
});

export default pool;

//A connection pool is a collection of database connections that can be reused to improve performance and reduce the overhead of creating new connections for each database operation.
//  In this code, we create a new instance of the Pool class from the pg module, which manages a pool of connections to the PostgreSQL database. 
// The configuration for the pool is read from environment variables defined in the .env file. 
// The pool is then exported for use in other parts of the application.