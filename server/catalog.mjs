// Send only the developer's submitted query. Never forward library or session data.
const query = `query Catalog($term:String!, $page:Int!){
 Page(page:$page,perPage:20){
   pageInfo{hasNextPage}
   media(type:MANGA,format:MANGA,isAdult:false,search:$term,sort:[SEARCH_MATCH,POPULARITY_DESC]){
     id title{english romaji native} genres countryOfOrigin averageScore status
   }
 }
}`;
export async function searchCatalog(req, res) {
  if (!res.locals.id) return res.sendStatus(401);
  const { term, page } = req.body || {};
  if (
    typeof term !== "string" ||
    !term.trim() ||
    term.length > 120 ||
    !Number.isInteger(page) ||
    page < 0 ||
    page > 499
  )
    return res.status(400).json({ error: "Enter a title to search." });
  try {
    const response = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        query,
        variables: { term: term.trim(), page: page + 1 },
      }),
    });
    if (response.status === 429)
      return res
        .status(429)
        .json({ error: "AniList is busy. Try again in a minute." });
    if (!response.ok) throw Error();
    const { data } = await response.json();
    res.json({
      titles: data.Page.media.map((m) => ({
        id: m.id,
        title: m.title.english || m.title.romaji || m.title.native,
        genres: m.genres,
        origin: m.countryOfOrigin,
        score: m.averageScore,
        status: m.status?.replaceAll("_", " "),
      })),
      more: data.Page.pageInfo.hasNextPage && page < 499,
    });
  } catch {
    res
      .status(502)
      .json({ error: "AniList is unavailable. Try again shortly." });
  }
}
