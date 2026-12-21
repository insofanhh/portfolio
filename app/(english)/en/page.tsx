import { readPublicProfile } from "@/lib/current-profile";
export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import Home from "@/components/portfolio-page";
export const metadata:Metadata={alternates:{canonical:"/en",languages:{vi:"/",en:"/en"}}};
export default async function Page(){return <Home initialProfile={await readPublicProfile()}/>;}
