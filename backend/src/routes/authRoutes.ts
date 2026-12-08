import {Router} from 'express';
import {register,login} from '../controllers/authController';

const router = Router();

//Register a new customer
router.post('/register', register);                     

//Login a customer
router.post('/login', login);




export default router;