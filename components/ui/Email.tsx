/** An email address that, when it has to wrap, breaks before the @ and not in the middle of a word. */
export default function Email({ address }: { address: string }) {
  const at = address.indexOf("@");
  return (
    <>
      {address.slice(0, at)}
      <wbr />
      {address.slice(at)}
    </>
  );
}
