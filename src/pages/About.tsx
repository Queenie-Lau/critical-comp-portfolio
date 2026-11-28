import { useState } from "react";
import { ABOUT, EMAIL, INTRO } from "../content";

export default function About() {
  const [message, setMessage] = useState("");

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setMessage("Email copied!");
    } catch {
      setMessage("Couldn't copy. Please select the address above.");
    }
  };

  return (
    <article className="about">
      <h1 className="page-title">About</h1>
      {ABOUT.map((text) => (
        <p key={text}>{text}</p>
      ))}
      <p>
        say hello here! <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
      </p>
      {/* <button className="pill" onClick={copyEmail}>Copy email</button> */}
      <p role="status">{message}</p>
    </article>
  );
}
