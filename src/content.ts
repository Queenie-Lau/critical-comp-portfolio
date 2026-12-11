import locatingPlaceImg from "./assets/test.jpeg";
import faceGeneratorImg from "./assets/test.jpeg";

export const NAME = { first: "queenie", last: "lau" };
export const EMAIL = "queenie@newschool.edu";

export const INTRO = {
  role: "NYC based creative technologist and designer at The New School",
  location: "Based in the heart of New York",
  welcome:
    "Welcome to my potpourri of experimental code, cinematic shorts, and ethereal imagery",
};

export type Category = "Critical Computation" | "Film" | "Photo";

export const SERVICES: { category: Category; title: string; blurb: string }[] = [
  { category: "Critical Computation", title: "Experimental code", blurb: "Interactive and playful things for screens." },
  // { category: "Film", title: "Cinematic shorts", blurb: "Short films and moving images." },
  // { category: "Photo", title: "Ethereal imagery", blurb: "Photography with a dreamy, filmic eye." },
];

export interface Project {
  slug: string;
  title: string;
  category: Category;
  year: string;
  description: string;
  image?: string;
  imageAlt?: string;
  link?: string;
}

export const PROJECTS: Project[] = [
  {
    slug: "locating-place-space",
    title: "Locating Place & Space",
    category: "Critical Computation",
    year: "2026",
    description: `This sketch interprets a memory written by Yun-Chen Lee about riding a single-seat chairlift up a quiet, snowless mountain in Japan. I never saw her photograph, so her words were my only reference. I focused on depth and repetition. Numbered chairs, support poles and cables shrink toward a distant point, suggesting the long, slow climb. A gradient sky and a broad green slope keep the setting calm, leaving the lift as the focus. Translating text into code meant deciding what the description left open, such as angle, spacing and shape. The result is less a copy of her photo than my reading of her memory.`,
    // image: locatingPlaceImg,
    link: "https://openprocessing.org/sketch/3001589/embed/?plusEmbedHash=28a520cb&userID=608883&plusEmbedTitle=true&show=sketch",
  },
  {
    slug: "face-generator",
    title: "Face Generator",
    category: "Critical Computation",
    year: "2026",
    description: `My original design sketch started out with an idea of featuring multiple Pompompurins transitioning from an angry state into a cheerful, smiling one surrounded by sparkles. Since we covered some great tools in class like sine and cosine for animations and shakes, and mapping mouse tracking with min and max functions, I wanted to explore vibe coding to see what I could accomplish and build using the tools I learned in class and in lab. Specifically, I chose to vibe code because I didn't initially know how to import or use the custom brush library effectively, nor how to build complex features like a subtle screen shake or a full particle system. I used this process as a learning tool to push far beyond what we covered in lecture. I learned how to upload and render external SVGs sourced online, and from there, I guided the AI to construct the interactive logic. I prompted it very specifically to build out the sad-state tear system with custom brush strokes flowing down the face, the happy-state heart and confetti particle generator, and the mouse-edge transition mechanics.  Through this assignment, I discovered how powerful code is for bridging static character art with real-time interactivity. By combining vector graphics with procedural elements like falling pastel tears and floating heart particles, Pompompurin truly comes to life. Working this way completely changes the design process because it allowed me to steer the AI assistant to handle the logic of the tools we learned, enabling me to learn from it while working alongside it.`,
    // image: faceGeneratorImg,
    link: "https://openprocessing.org/sketch/3014196/embed/?plusEmbedHash=150f20bd&userID=608883&plusEmbedTitle=true&show=sketch",
  },
  {
    slug: "experimental-clock",
    title: "Experimental Clock",
    category: "Critical Computation",
    year: "2026",
    description: `For my experimental clock, I wanted to abstract my day into generalized chunks of time that represent a structured routine, instead of counting every second, minute, and hour. I keep track of time according to my commitments, so I thought it would be a novel idea to track it by actions, starting with how I begin my mornings: drinking matcha. From 6 to 9am, the clock displays "It's matcha-o-clock." From 9am to 12pm I'd normally be working, so it displays "It's work-o-clock." Then comes my lunch break from 12 to 1pm ("lunch-o-clock"), followed by more work until 6pm. From 6 to 8pm it's dinner-o-clock, and from 8 to 10pm it's TV-o-clock. After that it's sleepy-o-clock until the morning comes around again.  I added kinetic typography in the background at a lower opacity that changes with each state, and a background gradient that shifts depending on the time of day. I also found an open source API for the sunrise and sunset times in New York City. Using that data, I added a sun that travels from left to right across the sky over the course of the day, and after sunset it disappears.  For the Manhattan skyline, I used one of my own photos and removed the background so I could place the text behind the buildings.  During my brainstorm, I came up with a few other ways to display time graphically. One was tracking time through water cascading down fountains or tubes: one for the hour (a slow current), one for the minute (a faster current), and one for the seconds (water drops). Another was representing time across timezones, where each world clock would be a visual square showing a slice of life in that city or country. No time would be displayed, but you'd see someone in that timezone doing something normal for that time, like biking to work, grabbing coffee with friends, or working.  I learned to work iteratively on this assignment. I started small by placing my background image on the canvas, then added the sun data API, then used anime.js to animate the initial text, and finally followed a tutorial to add the rotating typography in the background.`,
    link: "https://openprocessing.org/sketch/3019947/embed/?plusEmbedHash=9c3afc4b&userID=608883&plusEmbedTitle=true&show=sketch",
  },
  {
    slug: "exquisite-corpse",
    title: "Exquisite Corpse ",
    category: "Critical Computation",
    year: "2026",
    description: `Group: Emma Valle, Queenie Lau. Head by Emma, legs by Queenie. These legshave walked millions of miles over countless centuries. It came to a point where the Earth simply became one with the muscle fibers that expanded and contracted. Luna's legs eventually became a habitat for ethereal creatures, among the likes of fairies and butterflies. The inhabitants took great care of these legs as the legs provided a home for them.`,
    link: "https://openprocessing.org/sketch/3029660/embed/?plusEmbedHash=6efc0e18&userID=608883&plusEmbedTitle=true&show=sketch",
  },
  {
    slug: "optical-illusion",
    title: "Optical Illusion",
    category: "Critical Computation",
    year: "2026",
    description: `I started by looking at some 3D WebGL tutorials on the p5.js website and playing around with how to manipulate 3D objects on the x, y, and z axes. I found a free 3D star model online and decided to wrap an optical illusion pattern around it as a texture. It was mostly an experimental process where I kept tweaking the code and rotation values until the overlapping shapes created a really cool, disorienting visual effect.
I set up the 3D canvas and loaded up the star model along with the pattern image. Inside the draw loop, I added a couple of lighting effects to give the stars a shiny, metallic look. Then, I used a few nested loops to spin a whole array of these stars at slightly different speeds across the x, y, and z axes, which is what creates the somewhat ironic meditative hypnotic motion.
As for real-world uses, this could be displayed as digital art in an interactive gallery or projected onto physical spaces. It would also work great as a browser extension, potentially as a custom loading screen or an interactive background.`,
    link: "https://openprocessing.org/sketch/3036017/embed/?plusEmbedHash=324b9ee5&userID=608883&plusEmbedTitle=true&show=sketch",
  },
  {
    slug: "data-portrait",
    title: "Data Portrait",
    category: "Critical Computation",
    year: "2026",
    description: `For this project I tracked the food I ate over four days, from Monday, Oct 19 through Thursday, Oct 22. Every time I ate or drank something, I wrote it down and sorted it into one of four categories: meal, drink, snack, or dessert. One rule I set for myself: water doesn't count as a drink, so "drink" really means things like thai tea and matcha.
 
The portrait is a 3D scene with one blue plate for each day. Around each plate is a ring of small colored circles, one for every item I ate that day. A 3D model of my favorite item of the day sits on top of the plate, and a label with the date floats above it.

HOW TO READ IT
 
- Drag to spin the scene around, and scroll to zoom in and out
- Each blue plate is one day, labeled with its date. Monday is closest to you, and the days go back in order to Thursday
- Every small circle around a plate is one thing I ate or drank that day, so a plate with a lot of circles was a bigger eating day
- The colors are the categories:
    pastel pink   = meal
    pastel green  = drink
    pastel red    = snack
    pastel purple = dessert
- The 3D object on each plate is my favorite item of that day

The biggest thing I learned is that I forget what I eat. Even by the end of the same day, I had to stop and think about what I'd had, and I'm pretty sure I missed things. Wednesday only has three items, and I doubt that's the only thing I had. Tracking made me notice how much of my eating happens without me paying attention.
 
The second thing is that I don't drink enough. Looking at the green circles, there are hardly any. Thai tea on Monday and Tuesday, matcha on Thursday, and nothing on Wednesday. Because I decided water doesn't count, the portrait makes the gap pretty obvious, and it's a reminder that I should be drinking more liquids.
 
The third thing is that I probably need to cook more. Almost everything I ate was from a restaurant or takeout, such as the thai food, sushi, ramen, hot pot, a burrito.

Turning a list into a picture made patterns jump out that I wouldn't have noticed otherwise. However, a circle can't tell me how much I ate, how healthy it was, or how I felt afterward.`,
    link: "https://openprocessing.org/sketch/3042380/embed/?plusEmbedHash=4678bedb&userID=608883&plusEmbedTitle=true&show=sketch",
  },
  {
    slug: "origin-stories",
    title: "Origin Stories",
    category: "Critical Computation",
    year: "2026",
    description: `Whack-a-Mari-Luna is a silly take on the classic carnival game whack-a-mole. Instead of moles, my two cats, Mari and Luna, are the main characters. They pop up out of grassy holes in a 4x4 grid, and the player has to click them before they disappear. I wanted to make something fun and intuitive that anyone could pick up right away, and whack-a-mole already has rules that everyone knows. Making the "moles" my own cats gave it a personal touch.

How It Works

- The game lasts 30 seconds.
- The player starts with 3 lives, shown as hearts at the top of the screen.
- Mari and Luna pop up at random from the holes. Clicking one earns a point.
- Lemons also pop up from the holes. They are a trap: clicking a lemon costs one life.
- Cats that get away without being clicked don't cost anything, so the only thing to avoid is the lemons.
- The game ends when the 30 seconds are up or when all 3 lives are lost.
- At the end, the player sees their final score and can click to play again.

Storyboards

Frame 1: Start Screen
A pale blue and white screen with a little cat face made of text characters and the words "CLICK TO START." The player clicks anywhere to begin.

Frame 2: Gameplay
The 4x4 grid of grassy holes sits on the game background. Mari and Luna rise out of the holes, hold for a moment, then sink back down. Lemons appear in between. The timer is in the top left, the score is in the top right, and the three hearts are along the top.

I drew the pixel art for the grass, lemons, and hearts and uploaded them into the sketch. For the background, I used a photo I took of Luna on her walk and converted it into a pixel art image using an online generator.

Frame 3: Hitting a Lemon
The player clicks a lemon by mistake, and one of the full hearts turns into an empty heart. The player now has 2 lives left. Clicking a cat instead raises the score by 1.

Frame 4: End Screen
The background turns blue. The screen reads "TIME'S UP!" if the timer ran out, or "GAME OVER!" if all lives were lost. Below it are the final score and the line "click to play again." Clicking restarts the game.

I wanted to make a game that was fun, simple, and silly. Whack-a-mole is a game almost everyone already understands, so the player doesn't need instructions. That let me spend my time on the part I cared about most, which was making it about Mari and Luna. Turning my cats into the characters made the project feel personal and gave it more charm than a normal version would have.

The lemons were my way of adding some challenge. Without them, the game would just be clicking everything as fast as possible. With lemons, the player has to look at what is popping up before clicking, and the lives system gives a real reason to be careful. I also made the critters rise, hold, and sink with a smooth animation instead of just appearing and disappearing, because I wanted the game to feel lively and a little polished.`,
    link: "https://openprocessing.org/sketch/3055882/embed/?plusEmbedHash=08b43812&userID=608883&plusEmbedTitle=true&show=sketch",
  }
];

export const ABOUT: string[] = [
  "Hello! I'm Queenie, a multidisciplinary creative from Los Angeles with a background in film and computer science.",
  "My passion lies at the crossroads of visual arts, technology, and social impact.",
  "I'm a current MFA student at Parsons, The New School studying design and technology :)",
  "Previously, I was a software engineer at Apple on the creativity apps team, helping shape the tools creators use to tell their stories.",
  "It felt full circle, being able to contribute within the same space that once inspired me to make films of my own.",
  "My personal work lives in experiments, interactive websites that feel like playgrounds, and collaborative short films and photoshoots inspired by art, music, play, and quiet reflection."
];
