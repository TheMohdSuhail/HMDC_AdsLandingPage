import { PublicMessage } from "@/components/landing/public-message";

export default function NotFound() {
  return <PublicMessage title="Page not found" message="The page you are looking for does not exist." retry />;
}
