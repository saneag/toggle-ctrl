import { Feature, useFlag, useToggleCtrl, useToggleCtrlStatus } from "@toggle-ctrl/react";

export function App() {
  const client = useToggleCtrl();
  const { status } = useToggleCtrlStatus();
  const isNew = useFlag("new-checkout");

  return (
    <main>
      <h1>Checkout</h1>
      <p>Status: {status}</p>
      <Feature name="new-checkout" fallback={<p>Old checkout</p>}>
        <p>New checkout</p>
      </Feature>
      <button onClick={() => client.overrides.set("new-checkout", !isNew)}>
        Turn new-checkout {isNew ? "off" : "on"}
      </button>
    </main>
  );
}
