import { useState } from "react";
import { EMAIL } from "../content";

export default function Contact() {
  return (
    <article className="contact">
      <h1 className="page-title">Contact</h1>
      <p>
        say hello here! <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
      </p>
      <p>
        I'd love to collaborate on a project, discuss an opportunity, or just chat about all things cats, design, and technology!
      </p>
      <p>
        =＾• ⋏ •＾=
      </p>
    </article>
    
  );
}
