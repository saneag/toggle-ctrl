import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";

// Slow CI runners need more than the default 1 second for findBy and waitFor.
configure({ asyncUtilTimeout: 5000 });
