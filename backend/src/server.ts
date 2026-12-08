import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import prisma from "./config/prisma";
import { auntheticateToken } from "./middleware/authMiddleware";
import draftRoutes from "./routes/draftRoutes";
import adminRoutes from "./routes/adminRoutes";

dotenv.config();

const app = express();

const PORT = process.env.PORT || 3000;


import authRoutes from './routes/authRoutes';
  

// Middleware
app.use(cors());
app.use(express.json());
app.get("/api/protected",auntheticateToken,(req,res)=>{
  res.json({
    message: "You have accessed a protected route!",
    user:req.user,
  })
})
app.use('/api/auth', authRoutes);
app.use("/api/drafts",draftRoutes);
app.use("/api/admin",adminRoutes)

// Routes
app.get("/", (req, res) => {
  res.send("Creatlink Logistic is running!");
});



//health check
app.get('/api/health', (req, res) => {
    res.json({
        message:'Backend is working successfully!',
        status:'OK'
    })
});

app.get('/api/db-check', async (req, res) => {
    try {
      const results = await prisma.$queryRaw<Array<{ now: Date }>>
      `SELECT NOW()`;

      res.json({
        message: 'Database connection is working successfully!',
        databaseTime: results[0].now
      });
    } catch (error) {
      console.error('Error checking database connection:', error);
      res.status(500).json({
        message: 'Error checking database connection'
      });
    }
});

// Start the server
app.listen(PORT, () => {
  console.log(`Creatlink Logistic server is running on port ${PORT}`);
});