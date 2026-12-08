import { Request,Response } from "express";
import { randomBytes,createHash } from "crypto";
import prisma from "../config/prisma";

//Create an anonymous booking draft
export const createDraft =async (
    req:Request,
    res:Response
): Promise<void> =>{
    try{
        //1.Create a secure random access token
        const accessToken = randomBytes(32).toString("hex");

        //2.Hash the token before storing it
        const accessTokenHash = createHash("sha256")
        .update(accessToken)
        .digest("hex");

        //3. Set the draft expiry date (7 days)
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 7);

        //4. Create the draft in the db
        const draft = await prisma.bookingDraft.create({
            data:{
                draftAccessTokenHash: accessTokenHash,
                expiresAt,
            }
        });

        //5. Return the draft details and original token
        res.status(201).json({
            message: "Booking draft created successfully!",
            draft:{
                id:draft.id,
                status:draft.status,
                expiresAt: draft.expiresAt,
                createdAt:draft.createdAt
            },
            accessToken
        });
    } catch(error){
        console.error("Error creating booking draft:", error);

        res.status(500).json({
            message: "Something went wrong while creating the booking draft"
        })
    }
    
}

//Retrieve an existing anonymous booking draft
export const getDraft = async(
    req:Request,
    res:Response
):Promise<void> =>{
    try{
       //1. Get the draft ID from the URL
       const draftId = Number(req.params.id);

       if(!Number.isSafeInteger(draftId) || draftId <= 0){
        res.status(400).json({
            message: "Invalid draft ID."
        });
        return;
       }

       //2. Get access token from the request headers
       const accessToken = req.headers["x-draft-token"];

        if (typeof accessToken !== "string" || !accessToken.trim()) {
        res.status(401).json({
            message: "Draft access token is required.",
        });
        return;
        }
        // 3. Hash the supplied token
    const accessTokenHash = createHash("sha256")
      .update(accessToken)
      .digest("hex");

    // 4. Find the draft using its ID and token hash
    const draft = await prisma.bookingDraft.findFirst({
      where: {
        id: draftId,
        draftAccessTokenHash: accessTokenHash,
      },
      include: {
        locations: true,
        items: true,
        selectedServices: true,
      },
    });

    // 5. Check whether the draft exists
    if (!draft) {
      res.status(404).json({
        message: "Booking draft not found or access denied.",
      });
      return;
    }

    // 6. Check whether the draft has expired
    if (draft.expiresAt && draft.expiresAt <= new Date()) {
      res.status(410).json({
        message: "This booking draft has expired.",
      });
      return;
    }

    // 7. Return the draft
    res.status(200).json({
      message: "Booking draft retrieved successfully!",
      draft: {
        id: draft.id,
        status: draft.status,
        vehicleTypeId: draft.vehicleTypeId,
        helperQuantity: draft.helperQuantity,
        locations: draft.locations,
        items: draft.items,
        selectedServices: draft.selectedServices,
        expiresAt: draft.expiresAt,
        createdAt: draft.createdAt,
        updatedAt: draft.updatedAt,
      },
    });

  } catch (error) {
    console.error("Error retrieving booking draft:", error);

    res.status(500).json({
      message: "Something went wrong while retrieving the booking draft.",
    });
  }
};

// Update an existing booking draft
export const updateDraft = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        // 1. Get and validate the draft ID
        const draftId = Number(req.params.id);

        if (!Number.isSafeInteger(draftId) || draftId <= 0) {
            res.status(400).json({
                message: "Invalid draft ID."
            });
            return;
        }

        // 2. Get the access token from the request header
        const accessToken = req.headers["x-draft-token"];

        if (typeof accessToken !== "string" || !accessToken.trim()) {
            res.status(401).json({
                message: "Draft access token is required."
            });
            return;
        }

        // 3. Hash the supplied token
        const accessTokenHash = createHash("sha256")
            .update(accessToken)
            .digest("hex");

        // 4. Find the draft using its ID and token hash
        const draft = await prisma.bookingDraft.findFirst({
            where: {
                id: draftId,
                draftAccessTokenHash: accessTokenHash
            }
        });

        if (!draft) {
            res.status(404).json({
                message: "Booking draft not found or access denied."
            });
            return;
        }

        // 5. Check whether the draft has expired
        if (draft.expiresAt && draft.expiresAt <= new Date()) {
            res.status(410).json({
                message: "This booking draft has expired."
            });
            return;
        }

        if (draft.status === "CONVERTED" || draft.status === "EXPIRED") {
            res.status(400).json({
                message: "This booking draft can no longer be updated."
            });
            return;
        }

        // 6. Validate the fields supplied in the request
        const { vehicleTypeId, helperQuantity } = req.body;

        const allowedFields = ["vehicleTypeId", "helperQuantity"];
        const suppliedFields = Object.keys(req.body);

        if (
            suppliedFields.length === 0 ||
            suppliedFields.some(field => !allowedFields.includes(field))
        ) {
            res.status(400).json({
                message: "Please provide valid fields to update."
            });
            return;
        }

        const updateData: {
            vehicleTypeId?: number | null;
            helperQuantity?: number;
        } = {};

        // Validate vehicleTypeId if supplied
        if (Object.hasOwn(req.body, "vehicleTypeId")) {
            if (
                vehicleTypeId !== null &&
                (!Number.isSafeInteger(vehicleTypeId) || vehicleTypeId <= 0)
            ) {
                res.status(400).json({
                    message: "Invalid vehicle type ID."
                });
                return;
            }

            if (vehicleTypeId !== null) {
                const vehicle = await prisma.vehicleType.findFirst({
                    where: {
                        id: vehicleTypeId,
                        active: true
                    }
                });

                if (!vehicle) {
                    res.status(404).json({
                        message: "Vehicle type not found or inactive."
                    });
                    return;
                }
            }

            updateData.vehicleTypeId = vehicleTypeId;
        }

        // Validate helperQuantity if supplied
        if (Object.hasOwn(req.body, "helperQuantity")) {
            if (
                !Number.isSafeInteger(helperQuantity) ||
                helperQuantity < 0
            ) {
                res.status(400).json({
                    message: "Helper quantity must be a non-negative whole number."
                });
                return;
            }

            updateData.helperQuantity = helperQuantity;
        }

        // 7. Update the draft
        const updatedDraft = await prisma.bookingDraft.update({
            where: {
                id: draftId
            },
            data: updateData
        });

        // 8. Return the updated draft
        res.status(200).json({
            message: "Booking draft updated successfully!",
            draft: {
                id: updatedDraft.id,
                status: updatedDraft.status,
                vehicleTypeId: updatedDraft.vehicleTypeId,
                helperQuantity: updatedDraft.helperQuantity,
                updatedAt: updatedDraft.updatedAt
            }
        });

    } catch (error) {
        console.error("Error updating booking draft:", error);

        res.status(500).json({
            message: "Something went wrong while updating the booking draft."
        });
    }
};

export const updateDraftLocations = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        // 1. Validate the draft ID
        const draftId = Number(req.params.id);

        if (!Number.isSafeInteger(draftId) || draftId <= 0) {
            res.status(400).json({
                message: "Invalid draft ID."
            });
            return;
        }

        // 2. Get the draft access token
        const accessToken = req.headers["x-draft-token"];

        if (typeof accessToken !== "string" || !accessToken.trim()) {
            res.status(401).json({
                message: "Draft access token is required."
            });
            return;
        }

        // 3. Hash the token
        const accessTokenHash = createHash("sha256")
            .update(accessToken)
            .digest("hex");

        // 4. Find the draft
        const draft = await prisma.bookingDraft.findFirst({
            where: {
                id: draftId,
                draftAccessTokenHash: accessTokenHash
            }
        });

        if (!draft) {
            res.status(404).json({
                message: "Booking draft not found or access denied."
            });
            return;
        }

        // 5. Check draft expiry and status
        if (draft.expiresAt && draft.expiresAt <= new Date()) {
            res.status(410).json({
                message: "This booking draft has expired."
            });
            return;
        }

        if (draft.status === "CONVERTED" || draft.status === "EXPIRED") {
            res.status(400).json({
                message: "This booking draft can no longer be updated."
            });
            return;
        }

        // 6. Validate the locations array
        const { locations } = req.body;

        if (!Array.isArray(locations) || locations.length < 2) {
            res.status(400).json({
                message: "At least a pickup and drop-off location are required."
            });
            return;
        }

        // 7. Validate the location order and details
        for (let i = 0; i < locations.length; i++) {
            const location = locations[i];

            if (
                !location ||
                typeof location !== "object" ||
                typeof location.address !== "string" ||
                !location.address.trim()
            ) {
                res.status(400).json({
                    message: `Invalid address at location ${i + 1}.`
                });
                return;
            }

            const expectedKind =
                i === 0
                    ? "PICKUP"
                    : i === locations.length - 1
                        ? "DROPOFF"
                        : "STOP";

            if (location.kind !== expectedKind) {
                res.status(400).json({
                    message: `Location ${i + 1} must be ${expectedKind}.`
                });
                return;
            }

            if (
                location.latitude != null &&
                (typeof location.latitude !== "number" ||
                    !Number.isFinite(location.latitude) ||
                    location.latitude < -90 ||
                    location.latitude > 90)
            ) {
                res.status(400).json({
                    message: `Invalid latitude at location ${i + 1}.`
                });
                return;
            }

            if (
                location.longitude != null &&
                (typeof location.longitude !== "number" ||
                    !Number.isFinite(location.longitude) ||
                    location.longitude < -180 ||
                    location.longitude > 180)
            ) {
                res.status(400).json({
                    message: `Invalid longitude at location ${i + 1}.`
                });
                return;
            }

            if (
                location.floorNumber != null &&
                (!Number.isSafeInteger(location.floorNumber) ||
                    location.floorNumber < 0)
            ) {
                res.status(400).json({
                    message: `Invalid floor number at location ${i + 1}.`
                });
                return;
            }

            if (
                location.liftAvailable != null &&
                typeof location.liftAvailable !== "boolean"
            ) {
                res.status(400).json({
                    message: `Invalid lift availability at location ${i + 1}.`
                });
                return;
            }

            if (
                location.preferredDateTime != null &&
                (
                    typeof location.preferredDateTime !== "string" ||
                    !Number.isFinite(Date.parse(location.preferredDateTime))
                )
            ) {
                res.status(400).json({
                    message: `Invalid preferred date and time at location ${i + 1}.`
                });
                return;
            }
        }

        // 8. Replace the existing locations in a transaction
        await prisma.$transaction(async (tx) => {

            // Remove the previous locations
            await tx.bookingDraftLocation.deleteMany({
                where: {
                    draftId
                }
            });

            // Save the new locations
            await tx.bookingDraftLocation.createMany({
                data: locations.map((location, index) => ({
                    draftId,
                    sequence: index + 1,
                    kind: location.kind as "PICKUP" | "STOP" | "DROPOFF",
                    address: location.address.trim(),
                    latitude: location.latitude ?? null,
                    longitude: location.longitude ?? null,
                    contactName: location.contactName ?? null,
                    contactPhone: location.contactPhone ?? null,
                    floorNumber: location.floorNumber ?? 0,
                    liftAvailable: location.liftAvailable ?? null,
                    accessNotes: location.accessNotes ?? null,
                    preferredDateTime: location.preferredDateTime
                        ? new Date(location.preferredDateTime)
                        : null
                }))
            });
        });

        // 9. Retrieve the updated locations
        const updatedLocations = await prisma.bookingDraftLocation.findMany({
            where: {
                draftId
            },
            orderBy: {
                sequence: "asc"
            }
        });

        // 10. Return the updated locations
        res.status(200).json({
            message: "Booking locations updated successfully!",
            locations: updatedLocations
        });

    } catch (error) {
        console.error("Error updating booking locations:", error);

        res.status(500).json({
            message: "Something went wrong while updating booking locations."
        });
    }
};

export const updateDraftItems = async (
    req:Request,
    res:Response
): Promise<void> => {
    try{
        //1. Validate the draft ID
        const draftId = Number(req.params.id);

        if(!Number.isSafeInteger(draftId) || draftId <= 0){
            res.status(400).json({
                message: "Invalid draft ID"
            });
            return;
        }

        //2. Get the draft access token
        const accessToken = req.headers["x-draft-token"]

        if(typeof accessToken !== "string" || !accessToken.trim()){
            res.status(401).json({
                message: "Draft access token is required"
            });
            return;
        }
        //3. Hash the token
        const accessTokenHash = createHash("sha256")
        .update(accessToken)
        .digest("hex");

        //4. Find the draft
        const draft = await prisma.bookingDraft.findFirst({
            where: {
                id: draftId,
                draftAccessTokenHash:accessTokenHash
            }
        });

        if(!draft){
            res.status(404).json({
                message: "Booking draft not found or access denied"
            });
            return;
        }

        //5.Check expiry and status
        if(draft.expiresAt && draft.expiresAt <= new Date()){
            res.status(410).json({
                message: "Booking draft has expired"
            });
            return;
        }
          if (draft.status === "CONVERTED" || draft.status === "EXPIRED") {
            res.status(400).json({
                message: "This booking draft can no longer be updated."
            });
            return;
        }

        // 6. Validate the items array
        const { items } = req.body;

        if (!Array.isArray(items) || items.length === 0) {
            res.status(400).json({
                message: "Please provide at least one item."
            });
            return;
        }

        // 7. Validate each item
        for (let i = 0; i < items.length; i++) {
            const item = items[i];

            if (
                !item ||
                typeof item !== "object" ||
                Array.isArray(item)
            ) {
                res.status(400).json({
                    message: `Invalid item at position ${i + 1}.`
                });
                return;
            }

            const allowedFields = [
                "description",
                "quantity",
                "itemCategoryId"
            ];

            if (
                Object.keys(item).some(
                    field => !allowedFields.includes(field)
                )
            ) {
                res.status(400).json({
                    message: `Unexpected field in item ${i + 1}.`
                });
                return;
            }

            if (
                typeof item.description !== "string" ||
                !item.description.trim()
            ) {
                res.status(400).json({
                    message: `Item ${i + 1} must have a description.`
                });
                return;
            }

            if (
                !Number.isSafeInteger(item.quantity) ||
                item.quantity <= 0
            ) {
                res.status(400).json({
                    message: `Item ${i + 1} must have a quantity greater than zero.`
                });
                return;
            }

            if (
                item.itemCategoryId !== undefined &&
                item.itemCategoryId !== null &&
                (!Number.isSafeInteger(item.itemCategoryId) ||
                    item.itemCategoryId <= 0)
            ) {
                res.status(400).json({
                    message: `Invalid category ID for item ${i + 1}.`
                });
                return;
            }
        }

        // 8. Check that selected categories exist and are active
        const categoryIds = [
            ...new Set(
                items
                    .map((item: {
                        itemCategoryId?: number | null
                    }) => item.itemCategoryId)
                    .filter(
                        (id: number | null | undefined): id is number =>
                            id !== undefined && id !== null
                    )
            )
        ];

        if (categoryIds.length > 0) {
            const categories = await prisma.itemCategory.findMany({
                where: {
                    id: {
                        in: categoryIds
                    },
                    active: true
                },
                select: {
                    id: true
                }
            });

            if (categories.length !== categoryIds.length) {
                res.status(400).json({
                    message: "One or more item categories do not exist or are inactive."
                });
                return;
            }
        }

        // 9. Replace existing items with the submitted items
        await prisma.$transaction(async (tx) => {

            await tx.bookingDraftItem.deleteMany({
                where: {
                    draftId
                }
            });

            await tx.bookingDraftItem.createMany({
                data: items.map((item: {
                    description: string;
                    quantity: number;
                    itemCategoryId?: number | null;
                }) => ({
                    draftId,
                    description: item.description.trim(),
                    quantity: item.quantity,
                    itemCategoryId: item.itemCategoryId ?? null
                }))
            });
        });

        // 10. Retrieve the updated items
        const updatedItems = await prisma.bookingDraftItem.findMany({
            where: {
                draftId
            },
            include: {
                itemCategory: true
            },
            orderBy: {
                id: "asc"
            }
        });

        // 11. Return the updated items
        res.status(200).json({
            message: "Booking items updated successfully!",
            items: updatedItems
        });

    } catch (error) {
        console.error("Error updating booking items:", error);

        res.status(500).json({
            message: "Something went wrong while updating booking items."
        });
    }
};

export const updateDraftServices = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        // 1. Validate the draft ID
        const draftId = Number(req.params.id);

        if (!Number.isSafeInteger(draftId) || draftId <= 0) {
            res.status(400).json({
                message: "Invalid draft ID."
            });
            return;
        }

        // 2. Get the draft access token
        const accessToken = req.headers["x-draft-token"];

        if (typeof accessToken !== "string" || !accessToken.trim()) {
            res.status(401).json({
                message: "Draft access token is required."
            });
            return;
        }

        // 3. Hash the token
        const accessTokenHash = createHash("sha256")
            .update(accessToken)
            .digest("hex");

        // 4. Find the draft
        const draft = await prisma.bookingDraft.findFirst({
            where: {
                id: draftId,
                draftAccessTokenHash: accessTokenHash
            }
        });

        if (!draft) {
            res.status(404).json({
                message: "Booking draft not found or access denied."
            });
            return;
        }

        // 5. Check expiry and status
        if (draft.expiresAt && draft.expiresAt <= new Date()) {
            res.status(410).json({
                message: "This booking draft has expired."
            });
            return;
        }

        if (draft.status === "CONVERTED" || draft.status === "EXPIRED") {
            res.status(400).json({
                message: "This booking draft can no longer be updated."
            });
            return;
        }

        // 6. Validate the services array
        const { services } = req.body;

        // An empty array is allowed to remove all selected services
        if (!Array.isArray(services)) {
            res.status(400).json({
                message: "Services must be provided as an array."
            });
            return;
        }

        // 7. Validate each service selection
        for (let i = 0; i < services.length; i++) {
            const service = services[i];

            if (
                !service ||
                typeof service !== "object" ||
                Array.isArray(service)
            ) {
                res.status(400).json({
                    message: `Invalid service at position ${i + 1}.`
                });
                return;
            }

            const allowedFields = [
                "additionalServiceId",
                "quantity"
            ];

            if (
                Object.keys(service).some(
                    field => !allowedFields.includes(field)
                )
            ) {
                res.status(400).json({
                    message: `Unexpected field in service ${i + 1}.`
                });
                return;
            }

            if (
                !Number.isSafeInteger(service.additionalServiceId) ||
                service.additionalServiceId <= 0
            ) {
                res.status(400).json({
                    message: `Invalid service ID at position ${i + 1}.`
                });
                return;
            }

            if (
                !Number.isSafeInteger(service.quantity) ||
                service.quantity <= 0
            ) {
                res.status(400).json({
                    message: `Service quantity at position ${i + 1} must be greater than zero.`
                });
                return;
            }
        }

        // 8. Prevent duplicate service IDs
        const serviceIds = services.map(
            (service: { additionalServiceId: number }) =>
                service.additionalServiceId
        );

        if (new Set(serviceIds).size !== serviceIds.length) {
            res.status(400).json({
                message: "A service cannot be selected more than once. Update its quantity instead."
            });
            return;
        }

        // 9. Check that all selected services exist and are active
        if (serviceIds.length > 0) {
            const availableServices = await prisma.additionalService.findMany({
                where: {
                    id: {
                        in: serviceIds
                    },
                    active: true
                },
                select: {
                    id: true
                }
            });

            if (availableServices.length !== serviceIds.length) {
                res.status(400).json({
                    message: "One or more services do not exist or are inactive."
                });
                return;
            }
        }

        // 10. Replace the selected services in a transaction
        await prisma.$transaction(async (tx) => {

            // Remove previous selections
            await tx.draftAdditionalService.deleteMany({
                where: {
                    draftId
                }
            });

            // Save the new selections
            if (services.length > 0) {
                await tx.draftAdditionalService.createMany({
                    data: services.map((service: {
                        additionalServiceId: number;
                        quantity: number;
                    }) => ({
                        draftId,
                        additionalServiceId: service.additionalServiceId,
                        quantity: service.quantity
                    }))
                });
            }
        });

        // 11. Retrieve the updated selections
        const updatedServices =
            await prisma.draftAdditionalService.findMany({
                where: {
                    draftId
                },
                include: {
                    additionalService: true
                },
                orderBy: {
                    id: "asc"
                }
            });

        // 12. Return the updated selections
        res.status(200).json({
            message: "Additional services updated successfully!",
            services: updatedServices
        });

    } catch (error) {
        console.error("Error updating draft services:", error);

        res.status(500).json({
            message: "Something went wrong while updating additional services."
        });
    }
};
