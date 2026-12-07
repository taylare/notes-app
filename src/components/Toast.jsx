/** A small pastel message that floats near the bottom for a moment. */
export default function Toast({ message }) {
  if (!message) return null;
  return (
    <div className="toast" role="status" key={message.key}>
      {message.text}
    </div>
  );
}
