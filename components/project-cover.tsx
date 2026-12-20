"use client";
import { useI18n } from "@/components/i18n-provider";
import Image from "next/image";
import { Layers } from "lucide-react";
import { useState } from "react";
import { projectCoverFor, type Project } from "@/lib/profile";
import styles from "./project-cover.module.css";
export function ProjectCover({ project, index }: {
    project: Project;
    index: number;
}) {
    const { t, locale } = useI18n();
    const image = projectCoverFor(project);
    const [failed, setFailed] = useState<string>();
    const showImage = Boolean(image && image !== failed);
    return <div className={"project-cover " + (showImage ? styles.withImage : "")}>
  {showImage ? <>
   <Image className={styles.image} src={image} alt={t("Giao diện website ") + project.title} fill sizes="(max-width: 760px) calc(100vw - 40px), (max-width: 1100px) 32vw, 390px" unoptimized referrerPolicy="no-referrer" onError={() => setFailed(image)}/>
   <span className={styles.badge}>{String(index + 1).padStart(2, "0")} / {project.title}</span>
  </> : <><div className="project-number">{String(index + 1).padStart(2, "0")} / PROJECT</div><div className="project-emblem"><Layers size={42}/></div><div className="cover-title">{project.title}<span>{project.category}</span></div><span className="cover-star">✳</span></>}
 </div>;
}
