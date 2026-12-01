import { Router } from "express";
import { asyncHandler, ok } from "../lib/http";
import { buildBootstrap } from "../services/bootstrap";
import { dbFrom } from "./_db";

export const bootstrapRouter = Router();

/** GET /api/bootstrap — jeu de données complet, issu uniquement de la base. */
bootstrapRouter.get(
  "/",
  asyncHandler(async (req, res) => ok(res, await buildBootstrap(dbFrom(req))))
);
