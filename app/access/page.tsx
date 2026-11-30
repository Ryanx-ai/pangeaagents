import Brand from "../../components/Brand";
import AccessForm from "../../components/AccessForm";
import Sprite from "../../components/Sprite";
export default function Access() {
  return (
    <main className="access-page">
      <div className="access-left">
        <Brand />
        <AccessForm />
        <span className="muted">Pangea public test</span>
      </div>
      <div className="access-art">
        <img
          src="/pangea-agents/office/pangea-office-day.webp"
          alt="Your Pangea office"
        />
        <div className="access-welcome">
          <span className="speech">I’ll show you around.</span>
          <Sprite size={220} />
          <h2>Meet Ryan.</h2>
          <p>Your manager. Your first teammate.</p>
        </div>
      </div>
    </main>
  );
}
