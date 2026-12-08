import type { MdDoc } from "@/generated/prisma/client";
import { MdRenderer } from "./md-renderer";

interface IPostArticleProps {
  data: MdDoc;
}

export const PostArticle = ({ data: { createdAt, content } }: IPostArticleProps) => (
  <article className="max-w-3xl mx-auto">
    <p className="text-muted-foreground mb-2">{new Date(createdAt).toLocaleDateString()}</p>

    <MdRenderer content={content} />
  </article>
);
