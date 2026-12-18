import Nav from "@/components/Nav";

export default function WedgeLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Nav />
      {children}
    </>
  );
}
