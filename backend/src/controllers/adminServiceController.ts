import { Request, Response } from "express";
import prisma from "../config/prisma";

// Get all additional services for the active pricing configuration.
export const getAdditionalServices = async (
    req: Request,
    res: Response
) => {
    try {
        // Find the active pricing configuration.
        const pricingConfig = await prisma.pricingConfig.findFirst({
            where: {
                isActive: true
            }
        });

        if (!pricingConfig) {
            return res.status(404).json({
                message: "No active pricing configuration found."
            });
        }

        // Retrieve services belonging to this configuration.
        const services = await prisma.additionalService.findMany({
            where: {
                pricingConfigId: pricingConfig.id
            },
            orderBy: {
                id: "asc"
            }
        });

        return res.status(200).json({
            message: "Additional services retrieved successfully!",
            pricingConfigVersion: pricingConfig.version,
            services
        });

    } catch (error) {
        console.error("Error retrieving additional services:", error);

        return res.status(500).json({
            message: "Failed to retrieve additional services."
        });
    }
};


export const createAdditionalService = async (
    req: Request,
    res: Response
) => {
    try {
        const {
            code,
            name,
            description,
            price
        } = req.body;

        // Validate required fields.
        if (
            typeof code !== "string" ||
            !code.trim() ||
            typeof name !== "string" ||
            !name.trim() ||
            price === undefined ||
            price === null
        ) {
            return res.status(400).json({
                message: "Code, name and price are required."
            });
        }

        // Validate price.
        const servicePrice = Number(price);

        if (!Number.isFinite(servicePrice) || servicePrice < 0) {
            return res.status(400).json({
                message: "Price must be a valid non-negative number."
            });
        }

        // Find the active pricing configuration.
        const pricingConfig = await prisma.pricingConfig.findFirst({
            where: {
                isActive: true
            }
        });

        if (!pricingConfig) {
            return res.status(404).json({
                message: "No active pricing configuration found."
            });
        }

        // Create the service.
        const service = await prisma.additionalService.create({
            data: {
                pricingConfigId: pricingConfig.id,
                code: code.trim().toUpperCase(),
                name: name.trim(),
                description:
                    typeof description === "string" && description.trim()
                        ? description.trim()
                        : null,
                price: servicePrice
            }
        });

        return res.status(201).json({
            message: "Additional service created successfully!",
            service
        });

    } catch (error) {
        console.error("Error creating additional service:", error);

        return res.status(500).json({
            message: "Failed to create additional service."
        });
    }
};
