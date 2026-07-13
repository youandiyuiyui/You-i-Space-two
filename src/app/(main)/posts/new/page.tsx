import { AppHeader } from "@/components/AppHeader";
import { PostForm } from "./PostForm";

export default function NewPostPage() {
  return (
    <div className="screen active">
      <AppHeader back="/" title="投稿する" />
      <PostForm />
    </div>
  );
}
