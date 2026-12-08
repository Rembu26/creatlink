import { Router } from "express";
import {auntheticateToken, authorizeRoles } from "../middleware/authMiddleware";
import {getAdditionalServices,createAdditionalService} from "../controllers/adminServiceController";
const router = Router();

// Protect all Admin routes.
router.use(auntheticateToken,authorizeRoles("ADMIN"))

// Get all additional services.
router.get("/services", getAdditionalServices);

router.post("/services",createAdditionalService)

export default router;