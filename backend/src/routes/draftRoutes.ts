import { Router } from "express";
import { createDraft,
    getDraft,
    updateDraft,
    updateDraftLocations,
    updateDraftItems,
    updateDraftServices
 } from "../controllers/draftController";

const router = Router();

//Create a new anonymous bookin draft
router.post("/",createDraft);

//Retrieve an exisitng booking draft
router.get("/:id",getDraft);

router.patch("/:id",updateDraft);

router.put("/:id/locations",updateDraftLocations);

router.put("/:id/items",updateDraftItems)

router.put("/:id/services",updateDraftServices)




export default router;