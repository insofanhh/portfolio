import type { Metadata } from "next";
import Home from "@/components/portfolio-page";
export const metadata:Metadata={alternates:{canonical:"/",languages:{vi:"/",en:"/en"}}};
export default function Page(){return <Home/>;}
