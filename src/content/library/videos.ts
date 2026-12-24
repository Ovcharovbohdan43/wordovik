import type { Cue, LibraryVideo } from "@/modules/library/types";

/** NASA video is in the public domain. Phones get the light file, larger screens the sharper one. */
const nasa = (nasaId: string) => {
  const file = `https://images-assets.nasa.gov/video/${encodeURIComponent(nasaId)}/${encodeURIComponent(nasaId)}`;
  return {
    sources: [
      { src: `${file}~small.mp4`, type: "video/mp4", media: "(max-width: 640px)" },
      { src: `${file}~medium.mp4`, type: "video/mp4" },
    ],
    credit: "NASA",
    license: "Public domain",
    sourceUrl: `https://images.nasa.gov/details/${encodeURIComponent(nasaId)}`,
  };
};

/**
 * Open videos with English subtitles. The files stay with their publishers; the subtitles are in cues/, made
 * by `npm run library:build`.
 */
export const VIDEOS: LibraryVideo[] = [
  {
    id: "sintel",
    level: "A2",
    title: "Sintel",
    about: {
      ru: "Короткометражный фэнтези-фильм: девушка ищет своего дракона. Реплик мало, фразы простые. Есть сцены сражений.",
      uk: "Короткометражний фентезі-фільм: дівчина шукає свого дракона. Реплік мало, фрази прості. Є сцени боїв.",
    },
    duration: 888,
    sources: [
      { src: "https://upload.wikimedia.org/wikipedia/commons/transcoded/f/f1/Sintel_movie_4K.webm/Sintel_movie_4K.webm.480p.vp9.webm", type: 'video/webm; codecs="vp9, opus"' },
      { src: "https://archive.org/download/Sintel/sintel-2048-stereo_512kb.mp4", type: "video/mp4" },
    ],
    poster: "/library/sintel.webp",
    credit: "Blender Foundation, durian.blender.org",
    license: "CC BY 3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Sintel_movie_4K.webm",
  },
  {
    id: "exercise-in-space",
    level: "B1",
    title: "How Do Astronauts Exercise in Space?",
    about: { ru: "Как тренироваться, если вы ничего не весите: беговая дорожка на стене и штанга без штанги.", uk: "Як тренуватися, якщо ви нічого не важите: бігова доріжка на стіні та штанга без штанги." },
    duration: 87,
    ...nasa("jsc2025m000002_How_Do_Astronauts_Exercise_in_Space_250106-MP4"),
    poster: "/library/exercise-in-space.webp",
  },
  {
    id: "food-in-space",
    level: "B1",
    title: "What Do Astronauts Eat in Space?",
    about: { ru: "Почему на станции едят тортильи вместо хлеба и зачем космонавтам острый соус.", uk: "Чому на станції їдять тортильї замість хліба й навіщо астронавтам гострий соус." },
    duration: 88,
    ...nasa("What Do Astronauts Eat In Space"),
    poster: "/library/food-in-space.webp",
  },
  {
    id: "how-big-is-space",
    level: "B1",
    title: "How Big Is Space?",
    about: { ru: "Сколько лет ехать до Плутона на машине и где заканчивается Вселенная.", uk: "Скільки років їхати до Плутона автомобілем і де закінчується Всесвіт." },
    duration: 96,
    ...nasa("How Big is Space"),
    poster: "/library/how-big-is-space.webp",
  },
  {
    id: "what-is-a-black-hole",
    level: "B2",
    title: "What Is a Black Hole?",
    about: { ru: "Чёрная дыра на самом деле не дыра. Учёный NASA объясняет почему.", uk: "Чорна діра насправді не діра. Науковець NASA пояснює чому." },
    duration: 93,
    ...nasa("What is a Black Hole"),
    poster: "/library/what-is-a-black-hole.webp",
  },
  {
    id: "earthquakes-on-other-planets",
    level: "B2",
    title: "Are There Earthquakes on Other Planets?",
    about: { ru: "Лунотрясения, марсотрясения и что они рассказывают о планетах изнутри.", uk: "Місяцетруси, марсотруси й що вони розповідають про планети зсередини." },
    duration: 102,
    ...nasa("Are There Earthquakes On Other Planets_ - Horizontal Video"),
    poster: "/library/earthquakes-on-other-planets.webp",
  },
  {
    id: "star-stuff",
    level: "B2",
    title: "How Are We Made of Star Stuff?",
    about: { ru: "Железо и углерод в нашем теле появились в звёздах. Это не метафора.", uk: "Залізо й вуглець у нашому тілі з'явилися в зірках. Це не метафора." },
    duration: 92,
    ...nasa("How Are We Made of Star Stuff Horizontal"),
    poster: "/library/star-stuff.webp",
  },
  {
    id: "space-gardening",
    level: "C1",
    title: "Space Gardening",
    about: { ru: "Как растения находят, куда пускать корни, если нет ни верха, ни низа.", uk: "Як рослини розуміють, куди пускати коріння, якщо немає ні верху, ні низу." },
    duration: 267,
    ...nasa("248_SpaceGardening"),
    poster: "/library/space-gardening.webp",
  },
  {
    id: "black-hole-myths",
    level: "C1",
    title: "Shedding Light on Black Holes",
    about: { ru: "Четыре мифа о чёрных дырах и то, что известно на самом деле.", uk: "Чотири міфи про чорні діри й те, що відомо насправді." },
    duration: 246,
    ...nasa("301_BlackHoles"),
    poster: "/library/black-hole-myths.webp",
  },
];

export const findVideo = (id: string) => VIDEOS.find((v) => v.id === id);

export async function loadCues(id: string): Promise<Cue[]> {
  return (await import(`./cues/${id}.json`)).default as Cue[];
}
