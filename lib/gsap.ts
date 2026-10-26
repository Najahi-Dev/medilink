"use client";

import gsap from "gsap";
import { useGSAP } from "@gsap/react";

// Register plugins once; import gsap/useGSAP from here in client components.
gsap.registerPlugin(useGSAP);

export { gsap, useGSAP };
