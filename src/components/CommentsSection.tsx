import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageSquare, Loader2, Send, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export function CommentsSection({ commentTargetId }: { commentTargetId: string }) {
  const [authorName, setAuthorName] = useState("");
  const [commentText, setCommentText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const { data: comments, refetch } = useQuery({
    queryKey: ["comments", commentTargetId],
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subtitle_comments")
        .select("*")
        .eq("subtitle_id", commentTargetId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setIsAdmin(true);
    });
    const savedName = localStorage.getItem("comment_author_name");
    if (savedName) setAuthorName(savedName);
  }, []);

  const showToast = (text: string, type: "success" | "error") => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 4000);
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || !commentText.trim()) return;

    const lastSubmit = localStorage.getItem("last_comment_submit_time");
    const now = Date.now();
    if (lastSubmit && now - parseInt(lastSubmit, 10) < 15000) {
      showToast("Please wait 15 seconds before posting another comment!", "error");
      return;
    }

    const cleanAuthor = authorName.trim().slice(0, 60);
    const cleanComment = commentText.trim().slice(0, 1000);
    if (!cleanAuthor || !cleanComment) return;

    setSubmitting(true);
    const { error = null } = await supabase.from("subtitle_comments").insert({
      subtitle_id: commentTargetId,
      author_name: cleanAuthor,
      comment_text: cleanComment,
    });
    setSubmitting(false);

    if (error) {
      showToast(`Error: ${error.message}`, "error");
    } else {
      setCommentText("");
      localStorage.setItem("comment_author_name", authorName.trim());
      localStorage.setItem("last_comment_submit_time", String(now));
      showToast("Comment posted successfully!", "success");
      refetch();
    }
  };

  const handleDeleteComment = async (id: string) => {
    const { error } = await supabase.from("subtitle_comments").delete().eq("id", id);
    if (error) showToast(error.message, "error");
    else {
      showToast("Comment deleted", "success");
      refetch();
    }
  };

  return (
    <section
      className="bg-card-elevated rounded-3xl border border-border shadow-card p-5 sm:p-8 space-y-6 min-w-0 w-full"
      data-no-ad="true"
    >
      <h2 className="text-lg font-bold tracking-tight flex items-center gap-2">
        <MessageSquare className="w-5 h-5 text-primary" />
        Feedback & Comments{" "}
        <span className="text-xs font-normal text-muted-foreground">
          ({comments?.length ?? 0})
        </span>
      </h2>

      {toastMsg && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold ${
            toastMsg.type === "success"
              ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
              : "bg-destructive/15 text-destructive border border-destructive/30"
          }`}
        >
          {toastMsg.text}
        </div>
      )}

      <form onSubmit={handleCommentSubmit} className="space-y-4">
        <div className="grid sm:grid-cols-[200px_1fr] gap-3 min-w-0">
          <input
            type="text"
            required
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="Your Name *"
            maxLength={30}
            className="w-full px-4 py-2.5 rounded-xl bg-muted/60 border border-border focus:border-primary focus:outline-none text-sm transition-colors"
          />
          <div className="relative min-w-0">
            <input
              type="text"
              required
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Leave a comment or sync feedback... *"
              maxLength={300}
              className="w-full pl-4 pr-12 py-2.5 rounded-xl bg-muted/60 border border-border focus:border-primary focus:outline-none text-sm transition-colors"
            />
            <button
              type="submit"
              disabled={submitting}
              aria-label="Submit comment"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-primary text-primary-foreground grid place-items-center hover:opacity-90 transition cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-3 max-h-[380px] overflow-y-auto scrollbar-hide pt-1 min-w-0">
        {comments?.map((comment: any) => {
          const initials = comment.author_name ? comment.author_name.charAt(0).toUpperCase() : "?";
          const formattedDate = new Date(comment.created_at).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          });

          return (
            <div
              key={comment.id}
              className="flex gap-3 items-start p-3.5 rounded-2xl bg-muted/30 border border-border/50 group/comment min-w-0"
            >
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary border border-primary/20 font-bold text-xs grid place-items-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-foreground/90 truncate">{comment.author_name}</span>
                  <span className="text-[10px] text-muted-foreground shrink-0">{formattedDate}</span>
                </div>
                <p className="text-sm text-foreground/80 mt-1 leading-relaxed whitespace-pre-line break-words">
                  {comment.comment_text}
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleDeleteComment(comment.id)}
                  className="p-1.5 rounded bg-destructive/10 text-destructive border border-destructive/20 hover:bg-destructive hover:text-destructive-foreground transition opacity-0 group-hover/comment:opacity-100 cursor-pointer shrink-0"
                  title="Delete Comment"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
        {(!comments || comments.length === 0) && (
          <p className="text-center text-xs text-muted-foreground py-6">
            No comments yet. Be the first to leave feedback!
          </p>
        )}
      </div>
    </section>
  );
}
