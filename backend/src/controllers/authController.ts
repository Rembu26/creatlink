import {Request,Response} from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import prisma from '../config/prisma';
import dotenv from 'dotenv';

dotenv.config();

//check the JWT secret exists
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET is not defined');
}

//Register a new customer
export const register = async (
    req: Request, res: Response): Promise<void> => {
    try {
        //1. Get registration data from request body
        const {firstName, lastName, email, password, phone} = req.body;
        
        //2. Vaidate required fields
        if (!firstName || !lastName || !email || !password || !phone) {
            res.status(400).json({message: 'All fields are required'});
            return;
        }

        //3.Validate fields types
        if (typeof firstName !== 'string' || typeof lastName !== 'string' || typeof email !== 'string' || typeof password !== 'string' || typeof phone !== 'string') {
            res.status(400).json({message: 'Invalid registration information'});
            return;
        }

        //4. clean up input data
        const cleanedFirstName = firstName.trim();
        const cleanedLastName = lastName.trim();
        const cleanedPhone= phone.trim();
        const cleanedEmail = email.trim().toLowerCase();

        //5. Validate email format
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(cleanedEmail)) {
            res.status(400).json({message: 'Please provide a valid email address'});
            return;
        }

        //6.Validate password
        if (password.length < 8) {
            res.status(400).json({message: 'Password must be at least 8 characters long'});
            return;
        }

        if(
            !cleanedFirstName ||
            !cleanedLastName ||
            !cleanedPhone
        ) {
            res.status(400).json({message: 'All fields are required'});
            return;
        }

        //7. Check if the email already exists in the database
        const existingCustomer = await prisma.user.findUnique({
            where: {email: cleanedEmail},
        });

        if(existingCustomer) {
            res.status(400).json({message: 'An account with this email already exists'});
            return;
        }

        //8. Hash the password
        const passwordHash = await bcrypt.hash(password, 12);

        //9. Create a new customer in the database
        const user = await prisma.user.create({
            data: {
                firstName: cleanedFirstName,
                lastName: cleanedLastName,
                email: cleanedEmail,
                passwordHash,
                phone: cleanedPhone,
                role: 'CUSTOMER',
            },
        });

        //10. Generate a JWT token for the new customer
        const token = jwt.sign(
            {userId: user.id, role: user.role}, 
            JWT_SECRET, {expiresIn: '1h'}
        );

        //11. Send a success response
        res.status(201).json({
            message: 'Customer registered successfully',
            token,
            user: {
                id: user.id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                phone: user.phone,
                role: user.role,
            },
        });
    }catch (error) {
        console.error('Registering customer:', error);

        res.status(500).json({
            message: 'Something went wrong during registration'
        });
    }
};

export const login = async (req: Request, res: Response): Promise<void> => {
    try {
        //1. Get login data from request body
        const {email, password} = req.body;

        //2. Validate required fields
        if (!email || !password) {
            res.status(400).json({message: 'Email and password are required'});
            return;
        }   
        if (typeof email !== 'string' || typeof password !== 'string') {
            res.status(400).json({message: 'Invalid login information'});
            return;
        }

        //3. Clean up input data
        const cleanedEmail = email.trim().toLowerCase();

        //4 Findthe customer in the database by email
        const user = await prisma.user.findUnique({
            where: {email: cleanedEmail},
        });

        //5 Check if the user exists
        if (!user) {
            res.status(401).json({message: 'Invalid email or password'});
            return;
        }

        //6. Compare the provided password with the stored password hash
        const passwordMatch = await bcrypt.compare(
            password, user.passwordHash);

        if (!passwordMatch) {
            res.status(401).json({message: 'Invalid email or password'});
            return;
        }

        //7. Generate a JWT token for the authenticated user
        const token = jwt.sign(
            {userId: user.id, role: user.role}, 
            JWT_SECRET, {expiresIn: '1h'}
        );
        //8.Return the user details
        res.status(200).json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                phone: user.phone,
                role: user.role,
            },
        });
    } catch (error) {
        console.error('Logging in:', error);
        res.status(500).json({
            message: 'Something went wrong during login'
        });
    }
};
