/** Remounts on every route change, giving pages a short fade/slide entrance. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
