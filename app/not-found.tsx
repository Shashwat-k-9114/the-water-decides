import Link from "next/link";
export default function NotFound() {
  return <main id="main" className="hero"><div className="hero-inner" style={{ maxWidth: 640 }}><p className="tc">404</p><h1>Nothing flows here.</h1><p className="lede">That page doesn&apos;t exist in the lab.</p><p><Link className="btn primary" href="/overview">Go to the overview</Link></p></div></main>;
}
