import { Router } from "express";
import pollRoutes from "./poll.routes";
import voteRoutes from "./vote.routes";
import metricsRoutes from "./metrics.routes";
import sessionRoutes from "./session.routes";
import errorRoutes from "./error.routes";

const router = Router();

// Mount route modules
router.use("/polls", pollRoutes);
router.use("/polls", voteRoutes);
router.use("/sessions", sessionRoutes);
router.use("/errors", errorRoutes);
router.use("/", metricsRoutes);

export default router;
