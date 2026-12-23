import Markdown from "react-markdown";
import gfm from "remark-gfm";
export default function ArticleBody({children}){return <Markdown remarkPlugins={[gfm]}>{children}</Markdown>}
