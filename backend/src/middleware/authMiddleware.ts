import dotenv from "dotenv";
import { Request, Response, NextFunction } from "express";
import jwt, {JwtPayload} from "jsonwebtoken";


dotenv.config();

//Define the information stored in JWT
export interface AuthenticatedUser{
    userId: number;
    role: "ADMIN" | "CUSTOMER" | "DRIVER";
}

//Extend Express Request to include authenticated user
declare global{
    namespace Express{
        interface Request{
            user?:AuthenticatedUser
        }
    }
}

//Get our JWT secret from .env
const JWT_SECRET = process.env.JWT_SECRET;

if(!JWT_SECRET){
    throw new Error("JWT_SECRET is missing from .env");
}

//Middleware to verify the user's JWT token
export const auntheticateToken = (
    req:Request,
    res:Response,
    next: NextFunction
): void=>{
    try{
        //Get Authorization header
        const authHeader = req.headers.authorization;

        //check if the token was provided
        if(!authHeader || !authHeader.startsWith("Bearer")){
            res.status(401).json({
                message: "Access denied.Authentication token is required."
            });
            return;
        }

        //Extract the token
        const token = authHeader.split(" ")[1];

        //Verify the token
        const decoded = jwt.verify(token,JWT_SECRET)

        //Make sure the token contains the expected info
        if(
            typeof decoded === "string" ||
            typeof decoded.userId !== "number" ||
            !["ADMIN", "CUSTOMER", "DRIVER"].includes(
                decoded.role as string
            )
        ){
            res.status(401).json({
                message:"Invalid authentication token."
            });
            return;
        }

        //Attach the authenticated user's details to the request
        req.user ={
            userId:decoded.userId,
            role:decoded.role as AuthenticatedUser["role"],
        };
        //continue to the next middleware or route
        next();
    } catch(error){
        res.status(401).json({
            message:"Invalid or expired token"
        })
    }
}
//import type {AuthenticatedRoles} from "./authMiddleware";
//Restrict access to specific user roles
export const authorizeRoles = (
    ...allowedRoles:AuthenticatedUser["role"][]
)=>{
    return(
        req:Request,
        res:Response,
        next:NextFunction
    ): void => {
        // Check whether the user is authenticated
        if(!req.user){
            res.status(401).json({
                message: "You must be logged in"
            });
            return;
        }

        //Check whetehr the user's rokes is allowed
        if(!allowedRoles.includes(req.user.role)){
            res.status(403).json({
                message: "You do not have permission to access this resource."
            })
            return;
        }
        next();
    }
}