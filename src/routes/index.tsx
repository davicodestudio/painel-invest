import { createFileRoute } from "@tanstack/react-router";
import App from "../App";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Painel Invest — Acompanhe seu portfólio" },
      {
        name: "description",
        content: "Painel",
      },
      { property: "og:title", content: "Painel Invest — Acompanhe seu portfólio" },
      {
        property: "og:description",
        content: "Painel",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: App,
});
