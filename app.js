const SUPABASE_URL="https://zlyrvmkhvyhyrkgronlg.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_Mn_sZ5cRw__YVBtKccYSvg_WFd_gpQM";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const $=id=>document.getElementById(id);
const state={session:null,user:null,isOwner:false,movies:[],genres:[],watchlist:new Set(),activeGenre:"all",view:"home",selectedMovie:null,authMode:"login",search:""};
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toast=message=>{const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600)};
function showNamasteWelcome(name){const el=$("namaste-welcome");if(!el)return;el.innerHTML='<span class="namaste-icon">🙏</span><span><small>WELCOME TO CINEVERSE</small><b>नमस्ते, '+esc(name)+'</b><em>Your movie universe is ready.</em></span>';el.classList.add("show");clearTimeout(showNamasteWelcome.timer);showNamasteWelcome.timer=setTimeout(()=>el.classList.remove("show"),4800)}
function openModal(id){$(id).classList.add("open");$(id).setAttribute("aria-hidden","false");document.body.style.overflow="hidden"}
function closeModal(id){$(id).classList.remove("open");$(id).setAttribute("aria-hidden","true");document.body.style.overflow=""}
document.querySelectorAll("[data-close]").forEach(el=>el.addEventListener("click",()=>closeModal(el.dataset.close==="auth"?"auth-modal":el.dataset.close==="player"?"player-modal":"detail-modal")));
function setAuthMessage(message,success=false){$("auth-message").textContent=message;$("auth-message").classList.toggle("success",success)}
const authHashError=new URLSearchParams(window.location.hash.slice(1));if(authHashError.has("error_description")){setAuthMessage(authHashError.get("error_description"));history.replaceState(null,"",window.location.pathname+window.location.search)}
function setAuthMode(mode){state.authMode=mode;const signup=mode==="signup";$("login-tab").classList.toggle("active",!signup);$("signup-tab").classList.toggle("active",signup);$("auth-title").textContent=signup?"Create your account":"Welcome back";$("auth-subtitle").textContent=signup?"Join CineVerse and start building your movie universe.":"Sign in to save your favorites and write reviews.";$("submit-label").textContent=signup?"Create account":"Sign in";$("password").autocomplete=signup?"new-password":"current-password";setAuthMessage("")}
$("open-auth").addEventListener("click",async()=>{if(state.user){const {error}=await db.auth.signOut();if(error)toast(error.message);else toast("Signed out successfully.");return}openModal("auth-modal")});$("login-tab").addEventListener("click",()=>setAuthMode("login"));$("signup-tab").addEventListener("click",()=>setAuthMode("signup"));
$("reset-password").addEventListener("click",async()=>{const email=$("email").value.trim().toLowerCase();if(!email){setAuthMessage("Enter your email address first.");$("email").focus();return}const b=$("reset-password");b.disabled=true;try{const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+window.location.pathname});if(error)throw error;setAuthMessage("If this email is registered, a password reset link has been sent.",true)}catch(error){setAuthMessage(error.message||"Could not send the reset email.")}finally{b.disabled=false}});
$("google-btn").addEventListener("click",async()=>{const b=$("google-btn");b.disabled=true;setAuthMessage("Connecting to Google…",true);try{const {error}=await db.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.origin+window.location.pathname,queryParams:{prompt:"select_account"}}});if(error)throw error}catch(e){setAuthMessage(e.message);b.disabled=false}});
$("auth-form").addEventListener("submit",async e=>{e.preventDefault();const b=$("submit-btn");b.disabled=true;$("submit-label").textContent=state.authMode==="signup"?"Creating account…":"Signing in…";setAuthMessage("");try{const email=$("email").value.trim().toLowerCase(),password=$("password").value;if(state.authMode==="signup"){const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});if(error)throw error;setAuthMessage(data.session?"Account created and signed in.":"Check your email to confirm your account, then sign in.",true)}else{const {error}=await db.auth.signInWithPassword({email,password});if(error)throw error;setAuthMessage("Signed in successfully.",true)}}catch(e){const message=e?.message||"Sign in failed. Please try again.";setAuthMessage(message.includes("Invalid login credentials")?"Email or password is incorrect. If you used Google before, choose Continue with Google.":message)}finally{b.disabled=false;$("submit-label").textContent=state.authMode==="signup"?"Create account":"Sign in"}});
function updateAccount(){$("open-auth").hidden=false;$("open-auth").textContent=state.user?"Sign out":"Sign in";$("open-auth").setAttribute("aria-label",state.user?"Sign out":"Sign in");$("owner-panel").hidden=!state.isOwner;$("studio-nav").hidden=!state.isOwner;if(state.isOwner){loadGenresForForm();loadStreamUploadTargets()}}
let greetedUserId=null;
async function onSession(session){state.session=session;state.user=session?.user||null;state.isOwner=!!state.user&&state.user.email?.toLowerCase()==="ar5212773@gmail.com"&&state.user.app_metadata?.role==="admin"&&state.user.app_metadata?.cineverse_owner===true;updateAccount();if(state.user)await loadWatchlist();else state.watchlist.clear();updateAccount();renderMovies();if(session)closeModal("auth-modal")}
db.auth.onAuthStateChange((event,session)=>{state.session=session;state.user=session?.user||null;state.isOwner=!!state.user&&state.user.email?.toLowerCase()==="ar5212773@gmail.com"&&state.user.app_metadata?.role==="admin"&&state.user.app_metadata?.cineverse_owner===true;setTimeout(async()=>{updateAccount();if(state.user){await loadWatchlist();await loadViewerProfiles();await loadPlaybackData();await loadTitleReminders();if(state.isOwner)loadSeriesOptions()}else{state.watchlist.clear();state.viewerProfiles=[];state.currentProfile=null;state.reminderIds=new Set()}updateAccount();renderMovies();if(event==="SIGNED_IN"&&state.user){closeModal("auth-modal");if(greetedUserId!==state.user.id){greetedUserId=state.user.id;const displayName=state.user.user_metadata?.full_name||state.user.user_metadata?.name||state.user.email?.split("@")[0]||"CineVerse member";showNamasteWelcome(displayName)}}},0)});
async function loadTitleReminders(){if(!state.user){state.reminderIds=new Set();return}const {data,error}=await db.from("title_reminders").select("movie_id").eq("user_id",state.user.id);if(error){console.error(error);return}state.reminderIds=new Set((data||[]).map(r=>r.movie_id))}
async function toggleTitleReminder(movie){if(!state.user){openModal("auth-modal");setAuthMessage("Sign in to set a release reminder.");return}if(state.reminderIds.has(movie.id)){const {error}=await db.from("title_reminders").delete().eq("user_id",state.user.id).eq("movie_id",movie.id);if(error){toast(error.message);return}state.reminderIds.delete(movie.id)}else{const {error}=await db.from("title_reminders").insert({user_id:state.user.id,movie_id:movie.id});if(error){toast(error.message);return}state.reminderIds.add(movie.id)}$("detail-remind").textContent=state.reminderIds.has(movie.id)?"✓ Reminder set":"◷ Remind me";await loadTitleReminders();toast(state.reminderIds.has(movie.id)?"Reminder saved":"Reminder removed")}
async function loadWatchlist(){const {data,error}=await db.from("watchlist").select("movie_id").eq("user_id",state.user.id);if(error){console.error(error);return}state.watchlist=new Set((data||[]).map(x=>x.movie_id))}
async function loadCatalog(){ $("catalog-status").textContent="Loading your collection…";const {data,error}=await db.from("movies").select("id,slug,title,synopsis,content_type,release_date,runtime_minutes,age_rating,language,poster_url,backdrop_url,trailer_url,stream_url,stream_uid,stream_status,playback_type,is_featured,created_at").eq("status","published").order("is_featured",{ascending:false}).order("created_at",{ascending:false});if(error){$("catalog-status").textContent="Could not load the catalog. Please refresh and try again.";console.error(error);return}state.movies=data||[];const ids=state.movies.map(m=>m.id);if(ids.length){const {data:links}=await db.from("movie_genres").select("movie_id,genres(name)").in("movie_id",ids);const byId={};(links||[]).forEach(x=>{if(x.genres?.name)(byId[x.movie_id]??=[]).push(x.genres.name)});state.movies.forEach(m=>m.genreNames=byId[m.id]||[])}renderLanguageFilter();renderCatalogFilters();renderFeaturedRail();renderNewOnRail();renderHindiMoviesRail();$("catalog-count").textContent=state.movies.length;const {data:genres}=await db.from("genres").select("id,name,slug").order("name");state.genres=genres||[];renderGenreFilters();renderMovies()}
function renderFeaturedRail(){const rail=$("featured-rail");const featured=state.movies.filter(m=>m.is_featured).slice(0,12);if(!featured.length){$("featured-rail-section").hidden=true;return}$("featured-rail-section").hidden=false;rail.innerHTML=featured.map((m,i)=>`<article class="featured-tile" data-featured-id="${esc(m.id)}" style="animation-delay:${i*55}ms;--tile-image:${m.backdrop_url?`url("${esc(m.backdrop_url)}")`:m.poster_url?`url("${esc(m.poster_url)}")`:"linear-gradient(120deg,#57212c,#161820)"}"><span class="featured-play">▶</span><div class="featured-tile-copy"><small>✦ FEATURED ${m.content_type==="series"?"SERIES":m.content_type==="short"?"SHORT":"MOVIE"}</small><h3>${esc(m.title)}</h3><p>${esc([m.release_date?new Date(m.release_date+"T00:00:00").getFullYear():null,m.language,(m.genreNames||[]).slice(0,2).join(" · ")].filter(Boolean).join(" · "))}</p></div></article>`).join("");rail.querySelectorAll("[data-featured-id]").forEach(card=>card.addEventListener("click",()=>openDetails(card.dataset.featuredId)))}
function renderGenreFilters(){const row=$("genre-filters");row.innerHTML='<button class="filter-chip '+(state.activeGenre==="all"?"active":"")+'" data-genre="all">All</button>'+state.genres.map(g=>'<button class="filter-chip '+(state.activeGenre===g.name?"active":"")+'" data-genre="'+esc(g.name)+'">'+esc(g.name)+'</button>').join("");row.querySelectorAll("[data-genre]").forEach(b=>b.addEventListener("click",()=>{state.activeGenre=b.dataset.genre;renderGenreFilters();renderMovies()}))}
function renderCatalogFilters(){const years=[...new Set(state.movies.map(m=>m.release_date?new Date(m.release_date+"T00:00:00").getFullYear():null).filter(Boolean))].sort((a,b)=>b-a);const year=$("year-filter"),selectedYear=year.value;year.innerHTML='<option value="all">All years</option>'+years.map(y=>'<option value="'+y+'">'+y+'</option>').join("");year.value=years.includes(Number(selectedYear))?selectedYear:"all";const ratings=[...new Set(state.movies.map(m=>(m.age_rating||"").toUpperCase()).filter(Boolean))].sort();const rating=$("rating-filter"),selectedRating=rating.value;rating.innerHTML='<option value="all">All ratings</option>'+ratings.map(r=>'<option value="'+esc(r)+'">'+esc(r)+'</option>').join("");rating.value=ratings.includes(selectedRating)?selectedRating:"all"}
function renderLanguageFilter(){const select=$("language-filter");const current=select.value||"all";const languages=[...new Set(state.movies.map(m=>(m.language||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));select.innerHTML='<option value="all">All languages</option>'+languages.map(language=>`<option value="${esc(language)}">${esc(language)}</option>`).join("");select.value=languages.includes(current)?current:"all"}
function filteredMovies(){let list=[...state.movies];const language=$("language-filter").value;if(language!=="all")list=list.filter(m=>(m.language||"").trim()===language);const year=$("year-filter").value;if(year!=="all")list=list.filter(m=>m.release_date&&new Date(m.release_date+"T00:00:00").getFullYear()===Number(year));const rating=$("rating-filter").value;if(rating!=="all")list=list.filter(m=>(m.age_rating||"").toUpperCase()===rating);if(state.view==="movies")list=list.filter(m=>m.content_type==="movie");if(state.view==="hindi")list=list.filter(m=>m.content_type==="movie"&&(m.language||"").toLowerCase()==="hindi");if(state.view==="series")list=list.filter(m=>m.content_type==="series");if(state.view==="shorts")list=list.filter(m=>m.content_type==="short");if(state.view==="anime")list=list.filter(m=>(m.genreNames||[]).includes("Anime"));if(state.view==="kids")list=list.filter(m=>(m.genreNames||[]).includes("Family"));if(state.view==="watchlist")list=list.filter(m=>state.watchlist.has(m.id));if(state.activeGenre!=="all")list=list.filter(m=>(m.genreNames||[]).includes(state.activeGenre));if(state.search){const q=state.search.toLowerCase();list=list.filter(m=>(m.title+" "+(m.synopsis||"")+" "+(m.genreNames||[]).join(" ")).toLowerCase().includes(q))}const sort=$("sort-select").value;if(sort==="title")list.sort((a,b)=>a.title.localeCompare(b.title));if(sort==="oldest")list.sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));if(sort==="newest")list.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));return list}
function renderMovies(){const list=filteredMovies(),grid=$("movie-grid");$("section-title").textContent=state.view==="watchlist"?"Your watchlist":state.view==="hindi"?"Hindi Movies":state.view==="movies"?"Movies":state.view==="series"?"Series":state.view==="shorts"?"CineVerse Shorts":state.view==="anime"?"Anime universe":state.view==="kids"?"Kids & Family":state.search?"Search results":"Explore the universe";$("section-description").textContent=state.view==="hindi"?"Official Hindi movies available to play in CineVerse.":state.view==="watchlist"?"The stories you saved for later.":state.view==="shorts"?"Quick stories and vertical micro-shows.":state.view==="anime"?"Anime titles from your CineVerse library.":state.view==="kids"?"Family-friendly titles from your CineVerse library.":state.search?"Matching titles from the CineVerse catalog.":"A world of stories, all in one place.";grid.innerHTML=list.map((m,i)=>'<article class="movie-card" data-id="'+m.id+'" style="animation-delay:'+(i%10)*35+'ms"><div class="poster-wrap">'+(m.poster_url?'<img loading="lazy" src="'+esc(m.poster_url)+'" alt="'+esc(m.title)+' poster" onerror="this.style.display=\'none\'">':'<div class="poster-placeholder">CV</div>')+'<span class="movie-type">'+(m.content_type==="series"?"SERIES":m.content_type==="short"?"SHORT":"MOVIE")+'</span><div class="poster-overlay"><button class="quick-view" aria-label="View '+esc(m.title)+'">↗</button></div></div><div class="movie-info"><h3 class="movie-title">'+esc(m.title)+'</h3><div class="movie-sub"><span>'+esc(m.release_date?new Date(m.release_date+"T00:00:00").getFullYear():"New addition")+' · '+esc(m.language||"")+'</span><span>★ '+esc(m.age_rating||"")+'</span></div></div></article>').join("");$("catalog-status").textContent=list.length?list.length+" title"+(list.length===1?"":"s")+" to explore":state.view==="watchlist"&&!state.user?"Sign in to see your personal watchlist.":state.view==="watchlist"?"Your list is empty. Open a title and choose “Add to My List”.":state.movies.length?"No titles match these filters. Try another genre or search.":"Your CineVerse catalog is ready for its first titles. Sign in as the owner to publish movies and series.";grid.querySelectorAll(".movie-card").forEach(card=>card.addEventListener("click",()=>openDetails(card.dataset.id)))}
function setView(view){
 if(["history","profiles","premium","for-you"].includes(view)&&!state.user){openModal("auth-modal");return}
 if(view==="studio"&&!state.isOwner){toast("Owner access required.");return}
 state.view=view;
 if(["movies","hindi","series","shorts","anime","kids","watchlist","categories"].includes(view)){state.activeGenre="all";renderGenreFilters();renderMovies()}
 const page=["movies","hindi","series","shorts","anime","kids","watchlist","categories"].includes(view)?"catalog":view;
 document.querySelectorAll("main > [data-page]").forEach(section=>{const active=section.dataset.page===page;section.classList.toggle("page-inactive",!active);if(active&&section.id!=="owner-panel"&&section.id!=="continue-section")section.hidden=false});
 document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
 window.scrollTo({top:0,behavior:"smooth"});
 if(view==="for-you")renderForYou();
 if(view==="profiles")renderProfiles();
 if(view==="history")renderPlaybackRails();
 if(view==="premium"&&state.user)loadSubscriptionStatus();
 if(view==="studio"&&state.isOwner)loadSeriesOptions();
}
document.querySelectorAll(".nav-link").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
$("explore-btn").addEventListener("click",()=>{setView("movies");$("search-input").focus()});
["hero-watchlist","promo-watchlist"].forEach(id=>$(id).addEventListener("click",()=>setView("watchlist")));
$("search-input").addEventListener("input",e=>{state.search=e.target.value.trim();if(state.search&&!["movies","hindi","series","shorts","anime","kids","watchlist","categories"].includes(state.view))setView("movies");else renderMovies()});
$("sort-select").addEventListener("change",renderMovies);$("language-filter").addEventListener("change",renderMovies);$("year-filter").addEventListener("change",renderMovies);$("rating-filter").addEventListener("change",renderMovies);$("featured-next").addEventListener("click",()=>$("featured-rail").scrollBy({left:360,behavior:"smooth"}));$("featured-prev").addEventListener("click",()=>$("featured-rail").scrollBy({left:-360,behavior:"smooth"}));$("new-next").addEventListener("click",()=>$("new-on-rail").scrollBy({left:360,behavior:"smooth"}));$("new-prev").addEventListener("click",()=>$("new-on-rail").scrollBy({left:-360,behavior:"smooth"}));$("hindi-next").addEventListener("click",()=>$("hindi-movies-rail").scrollBy({left:360,behavior:"smooth"}));$("hindi-prev").addEventListener("click",()=>$("hindi-movies-rail").scrollBy({left:-360,behavior:"smooth"}));
async function toggleWatchlist(movie){if(!state.user){openModal("auth-modal");setAuthMessage("Sign in to save titles to your watchlist.");return}if(state.watchlist.has(movie.id)){const {error}=await db.from("watchlist").delete().eq("user_id",state.user.id).eq("movie_id",movie.id);if(error){toast(error.message);return}state.watchlist.delete(movie.id);toast("Removed from My List")}else{const {error}=await db.from("watchlist").insert({user_id:state.user.id,movie_id:movie.id});if(error){toast(error.message);return}state.watchlist.add(movie.id);toast("Added to My List")}$("detail-save").textContent=state.watchlist.has(movie.id)?"✓ In My List":"＋ Add to My List";renderMovies()}
async function openDetails(id){const movie=state.movies.find(m=>m.id===id);if(!movie)return;state.selectedMovie=movie;let seasonCount=0;if(movie.content_type==="series"){const {data:seasonRows}=await db.from("seasons").select("id").eq("series_id",movie.id).eq("status","published");seasonCount=(seasonRows||[]).length} $("detail-type").textContent=movie.content_type==="series"?"CINEVERSE SERIES":movie.content_type==="short"?"CINEVERSE SHORT":"CINEVERSE MOVIE";$("detail-title").textContent=movie.title;$("detail-meta").textContent=[movie.release_date?new Date(movie.release_date+"T00:00:00").getFullYear():null,movie.age_rating,movie.content_type==="series"?(seasonCount+" Season"+(seasonCount===1?"":"s")):(movie.runtime_minutes?movie.runtime_minutes+" min":null),movie.language,(movie.genreNames||[]).join(" · ")].filter(Boolean).join("  •  ");$("detail-synopsis").textContent=movie.synopsis||"More story details coming soon.";$("detail-backdrop").style.backgroundImage=movie.backdrop_url?'linear-gradient(0deg,#151720,transparent 90%),url("'+movie.backdrop_url.replace(/"/g,"%22")+'")':"linear-gradient(120deg,#49212c,#171820)";$("detail-save").textContent=state.watchlist.has(movie.id)?"✓ In My List":"＋ Add to My List";const upcoming=movie.release_date&&new Date(movie.release_date+"T00:00:00")>new Date();$("detail-remind").hidden=!upcoming;$("detail-remind").textContent=state.reminderIds.has(movie.id)?"✓ Reminder set":"◷ Remind me";$("detail-trailer").hidden=!movie.trailer_url;$("detail-play").hidden=!(movie.stream_url||(movie.stream_uid&&movie.stream_status==="ready"));$("detail-play").onclick=()=>startMovie(movie);await loadEpisodes(movie);await loadReviews(movie.id);openModal("detail-modal")}
$("detail-save").addEventListener("click",()=>state.selectedMovie&&toggleWatchlist(state.selectedMovie));
$("detail-remind").addEventListener("click",()=>state.selectedMovie&&toggleTitleReminder(state.selectedMovie));
$("detail-trailer").addEventListener("click",()=>{if(!state.selectedMovie?.trailer_url)return;window.open(state.selectedMovie.trailer_url,"_blank","noopener,noreferrer")});
async function loadReviews(movieId){$("review-list").innerHTML='<p class="review-empty">Loading reviews…</p>';const {data,error}=await db.from("reviews").select("user_id,rating,body,created_at").eq("movie_id",movieId).eq("status","published").order("created_at",{ascending:false}).limit(10);if(error){$("review-list").innerHTML='<p class="review-empty">Reviews are temporarily unavailable.</p>';return}const rows=data||[],userIds=[...new Set(rows.map(r=>r.user_id))];let profiles={};if(userIds.length){const {data:people}=await db.from("profiles").select("id,display_name").in("id",userIds);(people||[]).forEach(p=>profiles[p.id]=p.display_name)}$("review-list").innerHTML=rows.length?rows.map(r=>'<div class="review-item"><b>'+esc(profiles[r.user_id]||"CineVerse member")+'</b><span>'+"★".repeat(r.rating)+"☆".repeat(5-r.rating)+'</span><p>'+esc(r.body||"Rated this title.")+'</p></div>').join(""):'<p class="review-empty">No reviews yet. Be the first to share your thoughts.</p>'}
$("review-form").addEventListener("submit",async e=>{e.preventDefault();if(!state.user){openModal("auth-modal");return}const m=state.selectedMovie;if(!m)return;const rating=Number($("review-rating").value),body=$("review-body").value.trim();const {error}=await db.from("reviews").upsert({movie_id:m.id,user_id:state.user.id,rating,body,status:"published"},{onConflict:"movie_id,user_id"});if(error){$("review-message").textContent=error.message;return}$("review-message").textContent="Your review has been published."; $("review-body").value="";await loadReviews(m.id)});
async function loadGenresForForm(){const {data,error}=await db.from("genres").select("id,name").order("name");if(error)return;$("movie-genres").innerHTML=(data||[]).map(g=>'<option value="'+g.id+'">'+esc(g.name)+'</option>').join("")}
$("movie-form").addEventListener("submit",async e=>{e.preventDefault();if(!state.isOwner||!state.user){toast("Owner access required.");return}const form=e.currentTarget,fd=new FormData(form),button=$("publish-btn");button.disabled=true;button.textContent="Publishing…";$("admin-message").textContent="";try{const title=String(fd.get("title")).trim(),slug=String(fd.get("slug")).trim().toLowerCase().replace(/[^a-z0-9-]+/g,"-").replace(/^-|-$/g,"");const payload={title,slug,content_type:fd.get("content_type"),release_date:fd.get("release_date")||null,runtime_minutes:fd.get("runtime_minutes")?Number(fd.get("runtime_minutes")):null,age_rating:fd.get("age_rating")||null,language:fd.get("language")||null,poster_url:fd.get("poster_url")||null,backdrop_url:fd.get("backdrop_url")||null,trailer_url:fd.get("trailer_url")||null,stream_url:fd.get("stream_url")||null,playback_type:fd.get("playback_type")||"external",synopsis:fd.get("synopsis")||null,is_featured:fd.get("is_featured")==="on",status:"published",created_by:state.user.id};const {data,error}=await db.from("movies").insert(payload).select("id").single();if(error)throw error;const genreIds=Array.from($("movie-genres").selectedOptions).map(o=>o.value);if(genreIds.length){const {error:genreError}=await db.from("movie_genres").insert(genreIds.map(genre_id=>({movie_id:data.id,genre_id})));if(genreError)throw genreError}form.reset();$("admin-message").textContent="Published successfully.";toast("Title published to CineVerse.");await loadCatalog()}catch(err){$("admin-message").textContent=err.message||"Could not publish title."}finally{button.disabled=false;button.innerHTML='Publish title <span>↗</span>'}});
$("year").textContent=new Date().getFullYear();
(async()=>{const {data,error}=await db.auth.getSession();if(error)console.error(error);await onSession(data?.session||null);await loadCatalog();setView("home");if(state.user){await loadViewerProfiles();await loadPlaybackData();await loadTitleReminders();if(state.isOwner)loadSeriesOptions()}})();
state.currentProfile=null;
state.reminderIds=new Set();
state.progress=[];
state.history=[];
state.viewerProfiles=[];
const profileAvatars=[["star","🌟"],["comet","☄️"],["fox","🦊"],["panda","🐼"],["lion","🦁"],["owl","🦉"],["robot","🤖"],["rocket","🚀"],["cat","🐱"],["bear","🐻"],["unicorn","🦄"],["moon","🌙"]];
async function loadViewerProfiles(){
 if(!state.user)return;
 const {data,error}=await db.from("viewer_profiles").select("id,name,avatar_key,is_kids").eq("user_id",state.user.id).order("created_at");
 if(error){console.error(error);return}
 state.viewerProfiles=data||[];
 if(!state.viewerProfiles.length){const created=await db.from("viewer_profiles").insert({user_id:state.user.id,name:"Main Profile"}).select("id,name,avatar_key,is_kids").single();if(!created.error)state.viewerProfiles=[created.data]}
 if(!state.currentProfile||!state.viewerProfiles.some(p=>p.id===state.currentProfile))state.currentProfile=state.viewerProfiles[0]?.id||null;
 renderProfiles();
}
function renderProfiles(){
 const section=$("profiles-section"),list=$("profile-list");if(!state.user){section.hidden=true;return}
 section.hidden=false;list.innerHTML=state.viewerProfiles.map(p=>{const a=profileAvatars.find(x=>x[0]===p.avatar_key)?.[1]||"🙂";return '<button class="profile-chip '+(p.id===state.currentProfile?'active':'')+'" data-profile="'+p.id+'"><span class="profile-avatar">'+a+'</span><b>'+esc(p.name)+'</b></button>'}).join("")||'<p class="catalog-status">Create your first viewer profile.</p>';
 list.querySelectorAll("[data-profile]").forEach(b=>b.addEventListener("click",()=>{state.currentProfile=b.dataset.profile;renderProfiles();loadPlaybackData();renderProfileEditor()}));
 renderProfileEditor();
}
function renderProfileEditor(){
 const p=state.viewerProfiles.find(x=>x.id===state.currentProfile);if(!p)return;
 $("profile-edit-name").value=p.name;$("profile-kids").checked=!!p.is_kids;$("profile-edit-title").textContent="Edit "+p.name;
 $("avatar-picker").innerHTML=profileAvatars.map(([key,emoji])=>'<button type="button" class="avatar-option '+(p.avatar_key===key?'selected':'')+'" data-avatar="'+key+'" aria-label="Choose '+key+' avatar">'+emoji+'</button>').join("");
 $("avatar-picker").querySelectorAll("[data-avatar]").forEach(b=>b.addEventListener("click",()=>{$("avatar-picker").querySelectorAll(".avatar-option").forEach(x=>x.classList.toggle("selected",x===b));$("avatar-picker").dataset.selected=b.dataset.avatar}));
 $("avatar-picker").dataset.selected=p.avatar_key||"star";
}
$("profile-edit-form").addEventListener("submit",async e=>{e.preventDefault();const p=state.viewerProfiles.find(x=>x.id===state.currentProfile);if(!p||!state.user)return;const name=$("profile-edit-name").value.trim();if(!name){$("profile-edit-status").textContent="Enter a profile name.";return}const avatar_key=$("avatar-picker").dataset.selected||p.avatar_key||"star";const is_kids=$("profile-kids").checked;const {error}=await db.from("viewer_profiles").update({name,avatar_key,is_kids,updated_at:new Date().toISOString()}).eq("id",p.id).eq("user_id",state.user.id);if(error){$("profile-edit-status").textContent=error.message;return}p.name=name;p.avatar_key=avatar_key;p.is_kids=is_kids;$("profile-edit-status").textContent="Profile saved successfully.";renderProfiles();toast("Profile updated")});
async function loadStreamUploadTargets(){
 const select=$("stream-target");if(!select||!state.isOwner)return;
 const [moviesResult,seasonsResult,episodesResult]=await Promise.all([
  db.from("movies").select("id,title,content_type,stream_status").order("title"),
  db.from("seasons").select("id,series_id,season_number"),
  db.from("episodes").select("id,title,season_id,stream_status").order("episode_number")
 ]);
 if(moviesResult.error||seasonsResult.error||episodesResult.error){$("stream-upload-status").textContent="Could not load upload targets. Check owner permissions.";return}
 const seasons=new Map((seasonsResult.data||[]).map(s=>[s.id,s]));
 const seriesMap=new Map((moviesResult.data||[]).map(m=>[m.id,m.title]));
 const movieOptions=(moviesResult.data||[]).map(m=>'<option value="movie:'+m.id+'">Movie · '+esc(m.title)+' ['+esc(m.stream_status||"not_uploaded")+']</option>');
 const episodeOptions=(episodesResult.data||[]).map(ep=>{const season=seasons.get(ep.season_id),series=season?seriesMap.get(season.series_id):"Series";return '<option value="episode:'+ep.id+'">Episode · '+esc(series||"Series")+' S'+(season?.season_number||"?")+' · '+esc(ep.title)+' ['+esc(ep.stream_status||"not_uploaded")+']</option>'});
 select.innerHTML='<option value="">Choose movie or episode…</option><optgroup label="Movies / Shorts">'+movieOptions.join("")+'</optgroup><optgroup label="Series Episodes">'+episodeOptions.join("")+'</optgroup>';
}
async function cloudflareSyncSelected(){
 const value=$("stream-target").value;if(!value){$("stream-upload-status").textContent="Choose a movie or episode first.";return}
 const [targetType,targetId]=value.split(":");
 $("stream-upload-status").textContent="Checking Cloudflare encoding status…";
 const {data,error}=await db.functions.invoke("cloudflare-stream",{body:{action:"sync-status",targetType,targetId}});
 if(error||data?.error){$("stream-upload-status").textContent=error?.message||data.error;return}
 $("stream-upload-status").textContent=data.streamStatus==="ready"?"Video is ready to stream in CineVerse.":data.streamStatus==="error"?"Cloudflare reported a processing error: "+(data.errorReason||"No reason returned."):"Upload is stored; Cloudflare is still encoding the video.";
 await loadStreamUploadTargets();await loadCatalog();
}
$("stream-status-check").addEventListener("click",cloudflareSyncSelected);
$("stream-upload-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!state.isOwner||!state.user){toast("Owner access required.");return}
 const value=$("stream-target").value,file=$("stream-file").files?.[0];
 if(!value||!file){$("stream-upload-status").textContent="Choose a title and a video file.";return}
 if(!file.type.startsWith("video/")){$("stream-upload-status").textContent="Select a valid video file.";return}
 if(file.size>=30*1024**3){$("stream-upload-status").textContent="Cloudflare Stream accepts files smaller than 30 GB.";return}
 const [targetType,targetId]=value.split(":");
 const button=$("stream-upload-button");button.disabled=true;$("stream-upload-progress").value=0;
 $("stream-upload-status").textContent="Creating a secure one-time upload URL…";
 try{
  const {data,error}=await db.functions.invoke("cloudflare-stream",{body:{action:"create-upload",targetType,targetId,fileSize:file.size,fileName:file.name,maxDurationSeconds:14400}});
  if(error||!data?.uploadUrl)throw new Error(error?.message||data?.error||"Could not start Cloudflare upload.");
  $("stream-upload-status").textContent="Connecting to Cloudflare resumable upload…";
  const tusModule=await import("https://esm.sh/tus-js-client@4.3.1");
  const Upload=tusModule.Upload||tusModule.default?.Upload;
  if(!Upload)throw new Error("Resumable upload client could not be loaded. Refresh and try again.");
  const uploader=new Upload(file,{
   uploadUrl:data.uploadUrl,chunkSize:data.maxChunkSize||50*1024*1024,retryDelays:[0,3000,5000,10000,20000],
   metadata:{name:file.name,filetype:file.type||"application/octet-stream"},
   onError(error){$("stream-upload-status").textContent="Upload failed: "+error.message;button.disabled=false},
   onProgress(uploaded,total){const pct=Math.floor(uploaded/total*100);$("stream-upload-progress").value=pct;$("stream-upload-status").textContent="Uploading to Cloudflare: "+pct+"%"},
   onSuccess:async()=>{$("stream-upload-progress").value=100;$("stream-upload-status").textContent="Upload complete. Cloudflare is encoding the video…";button.disabled=false;await loadStreamUploadTargets();await cloudflareSyncSelected()}
  });
  uploader.start();
 }catch(error){$("stream-upload-status").textContent=error.message||"Upload could not be started.";button.disabled=false}
});
$("profile-form").addEventListener("submit",async e=>{e.preventDefault();if(!state.user)return;const name=new FormData(e.currentTarget).get("name").trim();const {data,error}=await db.from("viewer_profiles").insert({user_id:state.user.id,name}).select("id").single();if(error){toast(error.message);return}state.currentProfile=data.id;e.currentTarget.reset();await loadViewerProfiles();toast("Profile created")});
async function loadPlaybackData(){
 if(!state.user)return;
 const [p,h]=await Promise.all([
  db.from("playback_progress").select("id,movie_id,episode_id,position_seconds,duration_seconds,updated_at").eq("user_id",state.user.id).eq("viewer_profile_id",state.currentProfile).order("updated_at",{ascending:false}).limit(20),
  db.from("watch_history").select("id,movie_id,episode_id,watched_at").eq("user_id",state.user.id).eq("viewer_profile_id",state.currentProfile).order("watched_at",{ascending:false}).limit(30)
 ]);
 state.progress=p.data||[];state.history=h.data||[];
 const episodeIds=[...new Set(state.progress.map(x=>x.episode_id).filter(Boolean))];
 state.progressEpisodes={};
 if(episodeIds.length){
  const {data:eps}=await db.from("episodes").select("id,episode_number,title,season_id").in("id",episodeIds);
  const seasonIds=[...new Set((eps||[]).map(x=>x.season_id))];
  let seasons=[];
  if(seasonIds.length){const {data}=await db.from("seasons").select("id,season_number,series_id").in("id",seasonIds);seasons=data||[]}
  const seasonMap=new Map(seasons.map(x=>[x.id,x]));
  (eps||[]).forEach(ep=>state.progressEpisodes[ep.id]={...ep,season:seasonMap.get(ep.season_id)});
 }
 renderPlaybackRails();renderNewOnRail();renderForYou();
}
function renderForYou(){
 const grid=$("for-you-grid"),status=$("for-you-status");if(!grid||!status)return;
 if(!state.user){status.textContent="Sign in to get recommendations based on your own viewing.";grid.innerHTML="";return}
 const watched=new Set(state.history.map(x=>x.movie_id).filter(Boolean));
 const saved=new Set(state.watchlist);
 const genreScores=new Map();
 const addTaste=(movie,weight)=>{(movie?.genreNames||[]).forEach(g=>genreScores.set(g,(genreScores.get(g)||0)+weight))};
 state.history.forEach(row=>addTaste(state.movies.find(m=>m.id===row.movie_id),3));
 state.progress.forEach(row=>addTaste(state.movies.find(m=>m.id===row.movie_id),2));
 saved.forEach(id=>addTaste(state.movies.find(m=>m.id===id),2));
 const candidates=state.movies.filter(m=>!watched.has(m.id)&&!saved.has(m.id));
 const ranked=candidates.map(m=>{let score=(m.is_featured?1:0);(m.genreNames||[]).forEach(g=>score+=(genreScores.get(g)||0)*2);if(state.history.some(h=>{const seen=state.movies.find(x=>x.id===h.movie_id);return seen&&seen.language&&seen.language===m.language}))score+=1;if(state.history.length===0&&saved.size===0)score+=m.is_featured?4:0;return {movie:m,score}}).sort((a,b)=>b.score-a.score||new Date(b.movie.created_at)-new Date(a.movie.created_at)).slice(0,18).map(x=>x.movie);
 status.textContent=ranked.length?(genreScores.size?"Picked from genres and languages you watch or save.":"A starter mix of featured and recently added titles. Your mix gets smarter as you watch and save."):"No new titles to recommend yet. Add more movies to CineVerse or explore your watchlist.";
 grid.innerHTML=ranked.map((m,i)=>'<article class="movie-card" data-for-you-id="'+esc(m.id)+'" style="animation-delay:'+(i%10)*35+'ms"><div class="poster-wrap">'+(m.poster_url?'<img loading="lazy" src="'+esc(m.poster_url)+'" alt="'+esc(m.title)+' poster" onerror="this.style.display=\'none\'">':'<div class="poster-placeholder">CV</div>')+'<span class="movie-type">FOR YOU</span><div class="poster-overlay"><button class="quick-view" aria-label="View '+esc(m.title)+'">↗</button></div></div><div class="movie-info"><h3 class="movie-title">'+esc(m.title)+'</h3><div class="movie-sub"><span>'+esc(m.language||"")+'</span><span>'+esc((m.genreNames||[]).slice(0,2).join(" · "))+'</span></div></div></article>').join("");
 grid.querySelectorAll("[data-for-you-id]").forEach(card=>card.addEventListener("click",()=>openDetails(card.dataset.forYouId)));
}
function renderNewOnRail(){
 const rail=$("new-on-rail"),section=$("new-on-section");if(!rail||!section)return;
 const items=[...state.movies].sort((a,b)=>new Date(b.created_at||b.release_date||0)-new Date(a.created_at||a.release_date||0)).slice(0,18);
 section.hidden=!items.length;
 rail.innerHTML=items.map((m,i)=>'<article class="new-poster-tile" data-new-id="'+esc(m.id)+'" style="animation-delay:'+(i%12)*35+'ms">'+(m.poster_url?'<img loading="lazy" src="'+esc(m.poster_url)+'" alt="'+esc(m.title)+' poster" onerror="this.style.display=\'none\'">':'<div class="new-poster-placeholder">CV</div>')+'<div class="new-poster-shade"><b>'+esc(m.title)+'</b><small>'+esc([m.release_date?new Date(m.release_date+"T00:00:00").getFullYear():null,m.language].filter(Boolean).join(" · "))+'</small></div></article>').join("");
 rail.querySelectorAll("[data-new-id]").forEach(card=>card.addEventListener("click",()=>openDetails(card.dataset.newId)));
}
function renderHindiMoviesRail(){
 const rail=$("hindi-movies-rail"),section=$("hindi-movies-section");if(!rail||!section)return;
 const items=state.movies.filter(m=>m.content_type==="movie"&&(m.language||"").toLowerCase()==="hindi").sort((x,y)=>new Date(y.created_at||y.release_date||0)-new Date(x.created_at||x.release_date||0));
 section.hidden=!items.length;
 rail.innerHTML=items.map((m,i)=>'<article class="new-poster-tile" data-hindi-id="'+esc(m.id)+'" style="animation-delay:'+(i%12)*35+'ms">'+(m.poster_url?'<img loading="lazy" src="'+esc(m.poster_url)+'" alt="'+esc(m.title)+' poster" onerror="this.style.display=\'none\'">':'<div class="new-poster-placeholder">CV</div>')+'<div class="new-poster-shade"><b>'+esc(m.title)+'</b><small>'+esc([m.release_date?new Date(m.release_date+"T00:00:00").getFullYear():null,m.language,"Official upload"].filter(Boolean).join(" · "))+'</small></div></article>').join("");
 rail.querySelectorAll("[data-hindi-id]").forEach(card=>card.addEventListener("click",()=>openDetails(card.dataset.hindiId)));
}
function renderPlaybackRails(){
 const cp=$("continue-grid"),hp=$("history-grid");
 const rows=state.progress.filter(r=>r.movie_id&&r.position_seconds>0&&r.duration_seconds>0&&r.position_seconds<r.duration_seconds);
 $("continue-section").hidden=!rows.length;$("history-section").hidden=false;
 cp.innerHTML=rows.map(r=>{
  const m=state.movies.find(x=>x.id===r.movie_id);if(!m)return "";
  const pct=Math.min(100,Math.round(r.position_seconds/r.duration_seconds*100));
  const ep=state.progressEpisodes?.[r.episode_id];
  const episodeLabel=ep&&ep.season?"S"+ep.season.season_number+" E"+ep.episode_number:null;
  const left=Math.max(1,Math.ceil((r.duration_seconds-r.position_seconds)/60));
  const label=episodeLabel||m.title;
  const subtitle=episodeLabel?"Next Episode":left+"m left";
  return '<article class="continue-card" data-resume="'+esc(m.id)+'" data-episode="'+esc(r.episode_id||"")+'"><div class="continue-art">'+(m.backdrop_url||m.poster_url?'<img loading="lazy" src="'+esc(m.backdrop_url||m.poster_url)+'" alt="'+esc(m.title)+'" onerror="this.src=\''+esc(m.poster_url||"")+'\'">':'<div class="poster-placeholder">CV</div>')+'<span class="continue-play">▶</span><div class="progress-track"><span style="width:'+pct+'%"></span></div></div><div class="continue-card-copy"><h3>'+esc(label)+'</h3><p class="continue-subtitle">'+esc(subtitle)+'</p></div></article>';
 }).join("");
 hp.innerHTML=state.history.map(r=>{const m=state.movies.find(x=>x.id===r.movie_id);if(!m)return "";return '<article class="continue-card history-card" data-resume="'+esc(m.id)+'">'+(m.poster_url?'<img src="'+esc(m.poster_url)+'" alt="">':'<div class="poster-placeholder">CV</div>')+'<h3>'+esc(m.title)+'</h3></article>'}).join("");
 document.querySelectorAll("[data-resume]").forEach(el=>el.addEventListener("click",()=>{const m=state.movies.find(x=>x.id===el.dataset.resume);if(m)startMovie(m,true)}));
}
let progressTimer=null,activePlayback=null,activeHls=null;
function youtubeEmbedUrl(url){
 try{
  const parsed=new URL(url),host=parsed.hostname.toLowerCase(),parts=parsed.pathname.split("/").filter(Boolean);let id=null;
  if(host==="youtu.be"||host.endsWith(".youtu.be"))id=parts[0]||null;
  else if(host.includes("youtube.com")||host==="youtube-nocookie.com"){
   id=parsed.searchParams.get("v");
   if(!id){const index=parts.findIndex(part=>part==="embed"||part==="shorts");if(index>=0)id=parts[index+1]||null}
  }
  if(!id||!/^[A-Za-z0-9_-]{11}$/.test(id))return null;
  return "https://www.youtube-nocookie.com/embed/"+id+"?autoplay=1&playsinline=1&rel=0&modestbranding=1";
 }catch{return null}
}
function attachStream(url,type){
 const video=$("cine-player"),frame=$("external-player");
 if(activeHls){activeHls.destroy();activeHls=null}
 video.pause();video.removeAttribute("src");video.load();frame.src="about:blank";frame.hidden=true;video.hidden=false;
 const embed=type==="external"?youtubeEmbedUrl(url):null;
 if(embed){video.hidden=true;frame.hidden=false;frame.src=embed;return}
 if(type==="hls"&&window.Hls&&Hls.isSupported()){
  activeHls=new Hls({enableWorker:true});activeHls.loadSource(url);activeHls.attachMedia(video);activeHls.on(Hls.Events.MANIFEST_PARSED,()=>video.play().catch(()=>{}));return
 }
 video.src=url;
}
async function startMovie(movie,resume=false){
 let streamUrl=movie.stream_url,streamType=movie.playback_type;
 if(movie.stream_uid){
  if(movie.stream_status!=="ready"){toast("This movie is still being encoded by Cloudflare. Try again shortly.");return}
  const {data,error}=await db.functions.invoke("cloudflare-stream",{body:{action:"playback",targetType:"movie",targetId:movie.id}});
  if(error||!data?.playbackUrl){toast(error?.message||data?.error||"Could not create a secure playback session.");return}
  streamUrl=data.playbackUrl;streamType="hls";
 }
 if(!streamUrl){toast("This title has no playable video yet. The owner needs to upload it in Studio.");return}
 const canTrack=!!state.user;
 activePlayback=canTrack?{movie_id:movie.id,episode_id:null}:null;
 $("player-modal").classList.toggle("is-short",movie.content_type==="short");
 $("player-caption").textContent=movie.title;attachStream(streamUrl,streamType);openModal("player-modal");
 const prior=canTrack&&resume?state.progress.find(x=>x.movie_id===movie.id):null;
 const video=$("cine-player");
 video.onloadedmetadata=()=>{if(prior?.position_seconds)video.currentTime=prior.position_seconds;video.play().catch(()=>{})};
 clearInterval(progressTimer);
 if(canTrack){
  await db.from("watch_history").insert({user_id:state.user.id,viewer_profile_id:state.currentProfile,movie_id:movie.id});
  progressTimer=setInterval(()=>savePlaybackProgress(),10000);
 }
}
async function savePlaybackProgress(){
 const video=$("cine-player");if(!activePlayback||!state.user||!video.duration||!Number.isFinite(video.duration))return;
 const payload={user_id:state.user.id,viewer_profile_id:state.currentProfile,movie_id:activePlayback.movie_id,episode_id:activePlayback.episode_id,position_seconds:Math.floor(video.currentTime),duration_seconds:Math.floor(video.duration),updated_at:new Date().toISOString()};
 const key=activePlayback.movie_id?"movie_id":"episode_id",value=activePlayback.movie_id||activePlayback.episode_id;
 const existing=await db.from("playback_progress").select("id").eq("user_id",state.user.id).eq("viewer_profile_id",state.currentProfile).eq(key,value).maybeSingle();
 if(existing.data)await db.from("playback_progress").update(payload).eq("id",existing.data.id);
 else await db.from("playback_progress").insert(payload);
}
$("cine-player").addEventListener("timeupdate",()=>{if($("cine-player").currentTime>0&&Math.floor($("cine-player").currentTime)%30===0)savePlaybackProgress()});
$("cine-player").addEventListener("ended",async()=>{await savePlaybackProgress();clearInterval(progressTimer);activePlayback=null;if(activeHls){activeHls.destroy();activeHls=null}await loadPlaybackData()});
$("cine-player").addEventListener("pause",()=>{if(activePlayback)savePlaybackProgress()});
document.querySelectorAll('[data-close="player"]').forEach(el=>el.addEventListener("click",async()=>{await savePlaybackProgress();clearInterval(progressTimer);$("cine-player").pause();$("cine-player").removeAttribute("src");$("cine-player").load();$("cine-player").hidden=false;$("external-player").src="about:blank";$("external-player").hidden=true;activePlayback=null;if(activeHls){activeHls.destroy();activeHls=null}await loadPlaybackData()}));
async function loadEpisodes(movie){
 const list=$("episode-list");list.innerHTML="";
 if(movie.content_type!=="series")return;
 const {data:seasons,error}=await db.from("seasons").select("id,season_number,title").eq("series_id",movie.id).eq("status","published").order("season_number");
 if(error)return;
 for(const season of seasons||[]){
  const {data:episodes}=await db.from("episodes").select("id,episode_number,title,synopsis,video_url,stream_uid,stream_status,playback_type,runtime_minutes").eq("season_id",season.id).eq("status","published").order("episode_number");
  const block=document.createElement("div");block.innerHTML='<h3>'+esc(season.title||('Season '+season.season_number))+'</h3>'+((episodes||[]).map(ep=>'<div class="episode-row"><span>Episode '+ep.episode_number+' · '+esc(ep.title)+'</span><button data-episode="'+ep.id+'">▶ Play</button></div>').join("")||'<p class="catalog-status">Episodes coming soon.</p>');
  list.appendChild(block);
  block.querySelectorAll("[data-episode]").forEach(btn=>btn.addEventListener("click",()=>{const ep=episodes.find(x=>x.id===btn.dataset.episode);if(ep)startEpisode(movie,ep)}));
 }
}
async function startEpisode(movie,episode){
 let streamUrl=episode.video_url,streamType=episode.playback_type;
 if(episode.stream_uid){
  if(episode.stream_status!=="ready"){toast("This episode is still being encoded by Cloudflare. Try again shortly.");return}
  const {data,error}=await db.functions.invoke("cloudflare-stream",{body:{action:"playback",targetType:"episode",targetId:episode.id}});
  if(error||!data?.playbackUrl){toast(error?.message||data?.error||"Could not create a secure playback session.");return}
  streamUrl=data.playbackUrl;streamType="hls";
 }
 if(!streamUrl){toast("This episode has no playable video yet.");return}
 const canTrack=!!state.user;
 activePlayback=canTrack?{movie_id:null,episode_id:episode.id}:null;
 $("player-modal").classList.remove("is-short");$("player-caption").textContent=movie.title+" · "+episode.title;attachStream(streamUrl,streamType);openModal("player-modal");
 const video=$("cine-player");video.onloadedmetadata=()=>{if(!activeHls)video.play().catch(()=>{})};
 clearInterval(progressTimer);
 if(canTrack){
  await db.from("watch_history").insert({user_id:state.user.id,viewer_profile_id:state.currentProfile,episode_id:episode.id});
  progressTimer=setInterval(savePlaybackProgress,10000);
 }
}
async function loadSeriesOptions(){
 const {data}=await db.from("movies").select("id,title").eq("content_type","series").order("title");
 $("series-select").innerHTML='<option value="">Select a series</option>'+(data||[]).map(m=>'<option value="'+m.id+'">'+esc(m.title)+'</option>').join("");
}
$("season-form").addEventListener("submit",async e=>{e.preventDefault();if(!state.isOwner)return;const f=new FormData(e.currentTarget);const {data,error}=await db.from("seasons").insert({series_id:f.get("series_id"),season_number:Number(f.get("season_number")),title:f.get("title")||null,status:"published"}).select("id").single();$("episode-message").textContent=error?.message||"Season created.";if(!error){await loadSeasonOptions();e.currentTarget.reset()}});
async function loadSeasonOptions(){const series=$("series-select").value;if(!series){$("season-select").innerHTML='<option value="">Select season</option>';return}const {data}=await db.from("seasons").select("id,season_number,title").eq("series_id",series).order("season_number");$("season-select").innerHTML='<option value="">Select season</option>'+(data||[]).map(s=>'<option value="'+s.id+'">S'+s.season_number+' · '+esc(s.title||"Season "+s.season_number)+'</option>').join("")}
$("series-select").addEventListener("change",loadSeasonOptions);
$("episode-form").addEventListener("submit",async e=>{e.preventDefault();if(!state.isOwner)return;const f=new FormData(e.currentTarget);const {error}=await db.from("episodes").insert({season_id:f.get("season_id"),episode_number:Number(f.get("episode_number")),title:f.get("title"),runtime_minutes:f.get("runtime_minutes")?Number(f.get("runtime_minutes")):null,video_url:f.get("video_url")||null,playback_type:f.get("playback_type"),status:"published"});$("episode-message").textContent=error?.message||"Episode published.";if(!error)e.currentTarget.reset()});
document.querySelectorAll("[data-plan]").forEach(b=>b.addEventListener("click",async()=>{if(!state.user){openModal("auth-modal");return}b.disabled=true;const {error}=await db.from("subscriptions").insert({user_id:state.user.id,plan_code:b.dataset.plan,status:"pending"});$("subscription-status").textContent=error?error.message:"Your "+b.dataset.plan+" membership request is saved. It will activate only after payment verification.";if(!error)toast("Membership request saved");b.disabled=false;await loadSubscriptionStatus()}));
async function loadSubscriptionStatus(){if(!state.user)return;const {data,error}=await db.from("subscriptions").select("plan_code,status,ends_at").eq("user_id",state.user.id).order("created_at",{ascending:false}).limit(1).maybeSingle();$("subscription-status").textContent=error?"Membership details are temporarily unavailable.":data?("Latest request: "+data.plan_code+" · "+data.status+(data.ends_at?" · until "+new Date(data.ends_at).toLocaleDateString():"")):"No membership request yet."}
