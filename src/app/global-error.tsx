"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#F8F6EF", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ color: "#173D32" }}>Something went wrong</h1>
          <p style={{ color: "#5D6B64" }}>Please try again in a moment.</p>
          <button onClick={reset} style={{ background: "#173D32", color: "#fff", border: 0, borderRadius: 999, padding: "12px 24px" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
