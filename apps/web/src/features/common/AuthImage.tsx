import { useEffect, useState } from "react";
import { apiClient } from "../../app/data/apiClient";

function needsAuthenticatedFetch(src: string): boolean {
  return src.startsWith("/api/v1/");
}

/**
 * Renders images that live behind Bearer-authenticated API routes without
 * putting tokens in URLs. Public/mock asset paths pass straight through.
 */
export function AuthImage({
  src,
  alt = "",
  className,
  loading = "lazy",
  fallback = null,
}: {
  src: string;
  alt?: string;
  className?: string;
  loading?: "lazy" | "eager";
  fallback?: React.ReactNode;
}) {
  const isProtected = needsAuthenticatedFetch(src);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isProtected) return;
    let active = true;
    let created: string | null = null;
    setFailed(false);
    setBlobUrl(null);
    apiClient
      .get<Blob>(src, { responseType: "blob" })
      .then((res) => {
        if (!active) return;
        created = URL.createObjectURL(res.data);
        setBlobUrl(created);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [src, isProtected]);

  if (failed) return <>{fallback}</>;
  const resolved = isProtected ? blobUrl : src;
  if (!resolved) return <>{fallback}</>;
  return <img src={resolved} alt={alt} loading={loading} className={className} />;
}
