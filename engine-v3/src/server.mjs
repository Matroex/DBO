import {battleSweeper} from './db/battle-retention.mjs';
import {pruneDailyRows,pruneSmithAttempts,pruneOrbOpponents} from './db/history-retention.mjs';
import {createHash} from 'node:crypto';
import {customAssetHandler,customAssetReader} from './content/custom-assets.mjs';
import {prepareStatements} from './db/prepared.mjs';
import {worldPresenceHandler} from './battle/world-presence.mjs';
import {advanceWorldBosses,worldBossHandler} from './battle/world-boss.mjs';
import {groupBossHandler,groupBossesOnMaps,startGroupBossWorker} from './battle/group-boss.mjs';
import {tickKiEnergy} from './inventory/ki-energy.mjs';
import {publishedCardRules,cardItemIds} from './content/card-rules.mjs';
import {sessionHash} from './auth/credentials.mjs';
import {onlineWorldReady,readRuntimeOptions,requestClientIp} from './online-runtime.mjs';
import {readActiveWorldPublication} from './battle/world-published-catalog.mjs';
import {dailyHandler} from './character/daily-http.mjs';
import {DailyActivityService} from './character/daily-activities.mjs';
import { createServer } from 'node:http';
import {worldMapHandler} from './battle/world-map-http.mjs';
import {createWorldRuntime} from './battle/world-runtime.mjs';
import {databaseReady} from './readiness.mjs';
import { route } from '../dist/application/api.js';
import { pathToFileURL } from 'node:url';
import { AuthService } from './auth/service.mjs';
import { authHandler } from './auth/http.mjs';
import {createMailer} from './auth/mailer.mjs';
import pg from 'pg';
import {startTournamentWorker} from './battle/tournament-worker.mjs';
import {Worker} from 'node:worker_threads';
import {createStagingWorldService} from './battle/world-adapters.mjs';
import {tournamentHandler} from './battle/tournament-http.mjs';
import {arenaHandler} from './battle/arena-http.mjs';
import {marketHandler} from './character/market-http.mjs';
import {cardsHandler,cardPlayHandler} from './character/cards-http.mjs';
import {startCardWorker} from './character/card-play.mjs';
import {rankingHandler} from './character/ranking-http.mjs';
import {mailHandler} from './character/mail-http.mjs';
import {friendsHandler} from './character/friends.mjs';
import {titlesHandler} from './character/titles.mjs';
import {renameHandler} from './character/rename.mjs';
import {chatHandler} from './character/chat.mjs';
import {moderationHandler} from './character/moderation.mjs';
import {staffTitleHandler} from './character/staff-titles.mjs';
import {guildWarsHandler,settleGuildWars} from './character/guild-wars.mjs';
import {settlePlanetPayout} from './character/guild-conquest.mjs';
import {pvpMapHandler} from './battle/pvp-map.mjs';
import {DragonBallService,dragonBallHandler} from './character/dragon-balls.mjs';
import {guildArtHandler,readGuildImage} from './character/guild-art.mjs';
import {gmCharacterToolsHandler} from './character/gm-character-tools.mjs';
import {guildHandler} from './character/guild-http.mjs';
import {CharacterService} from './character/service.mjs';
import {characterHandler} from './character/http.mjs';
import {avatarHandler,readAvatar} from './character/avatar-http.mjs';
import {upgradeHandler} from './inventory/upgrade-http.mjs';
import {planHandler} from './inventory/plan-http.mjs';
import {skillsHandler} from './character/skills-http.mjs';
import {combatStatsHandler} from './character/combat-stats-http.mjs';
import {inventoryHandler} from './inventory/inventory-http.mjs';
import {worldSettingsHandler} from './battle/world-settings-http.mjs';
import {worldStatusHandler} from './battle/world-status-http.mjs';
import {worldCommandHandler,createGuardedWorldService} from './battle/world-command-http.mjs';
import {worldPositionHandler,createPositionService} from './battle/world-position-http.mjs';
import {worldEditorHandler} from './battle/world-editor-http.mjs';
import {WorldEditorPublication} from './battle/world-editor-publication.mjs';
import {WorldEditorRepository} from './battle/world-editor-repository.mjs';
import {knowledgeHandler} from './content/knowledge-http.mjs';
import {contentStudioHandler} from './content/studio-http.mjs';
import {StudioPublication} from './content/studio-publication.mjs';
import {QuestService} from './content/quest-service.mjs';
import {questHandler} from './content/quest-http.mjs';
import {travelHandler,TravelService} from './character/travel.mjs';
import {shopHandler,ShopService} from './character/shop.mjs';
import {forgeHandler,ForgeService} from './character/forge.mjs';
import {hunterHandler,hunterStatusHandler,HunterService} from './character/hunter.mjs';
import {premiumHandler,PremiumShopService} from './character/premium-shop.mjs';
import {paymentHandler,ZeniPaymentService,stripeSettings} from './character/zeni-payments.mjs';
import {powerTowerHandler,PowerTowerService} from './character/power-tower.mjs';
import {storageHandler,capsuleHandler,StorageService,CapsuleService} from './character/storage.mjs';
import {fishingHandler,FishingService} from './character/fishing.mjs';
import {markTraderHandler,MarkTraderService} from './character/mark-trader.mjs';
import {elderKaiHandler,ElderKaiService} from './character/elder-kai.mjs';
import {SpiritService} from './character/spirit-session.mjs';
import {spiritHandler} from './character/spirit-http.mjs';
import {TrainingService} from './character/training-service.mjs';
import {RebirthService,rebirthHandler} from './character/rebirth.mjs';
import {techniqueHandler} from './character/technique-http.mjs';
import {combatLayoutHandler} from './battle/combat-layout-http.mjs';
import {trainingHandler} from './character/training-http.mjs';
import {ContentStudioRepository} from './content/studio-repository.mjs';
import {readFile,realpath,readdir,stat} from 'node:fs/promises';
import {fillLegal} from './legal.mjs';
import {fileURLToPath} from 'node:url';
import {resolve,sep,extname} from 'node:path';
// Pamięć podręczna przeglądarki: bez niej każde wejście do gry pobierało od nowa kod i grafiki map (po kilka MB).
// Grafika: przeglądarka używa kopii od razu, a nową wersję sprawdza w tle (wymiana pliku widoczna przy kolejnym wejściu).
const ART_CACHE='public, max-age=300, stale-while-revalidate=604800';
// Obok dużych PNG/JPG leży ich kopia NAZWA.png.webp (5-8 razy mniejsza); przeglądarki z obsługą WebP dostają ją zamiast oryginału.
async function preferWebp(req,target,headers){
 if(!/\.(png|jpe?g)$/i.test(target))return target;
 headers.Vary='Accept';
 if(!/image\/webp/.test(req.headers.accept??''))return target;
 const alt=target+'.webp';
 if(!await stat(alt).then(()=>true,()=>false))return target;
 headers['Content-Type']='image/webp';return alt;
}
const clientHas=(req,etag)=>String(req.headers['if-none-match']??'').replace(/-(gzip|zstd)"/g,'"').includes(etag);
function sendCached(req,res,body,headers,cacheControl,etag='"'+createHash('sha1').update(body).digest('base64url')+'"'){
 const all={...headers,'Cache-Control':cacheControl,ETag:etag};
 // Caddy po skompresowaniu odpowiedzi dopisuje do ETag końcówkę -gzip albo -zstd.
 if(clientHas(req,etag)){res.writeHead(304,all);res.end();return;}
 res.writeHead(200,{...all,'Content-Length':Buffer.byteLength(body)});res.end(body);
}
// Skrót pliku pamiętamy do zmiany daty lub rozmiaru, więc ponowne wejście gracza (304) nie czyta ani nie liczy
// skrótu kilkumegabajtowych grafik. shortcut: pamięć rośnie o jeden wpis na plik; wystarczy do czasu restartu.
const fileTags=new Map();
async function sendFile(req,res,file,headers,cacheControl,transform=null){
 const info=await stat(file),key=file+'|'+info.mtimeMs+'|'+info.size,known=fileTags.get(key);
 if(known&&clientHas(req,known)){res.writeHead(304,{...headers,'Cache-Control':cacheControl,ETag:known});res.end();return;}
 let body=await readFile(file);if(transform)body=transform(body);
 const etag='"'+createHash('sha1').update(body).digest('base64url')+'"';fileTags.set(key,etag);
 sendCached(req,res,body,headers,cacheControl,etag);
}
const playerAssets=new Map([
 ['/play',['play.html','text/html; charset=utf-8']],
 ['/play-start.mjs',['play-start.mjs','text/javascript; charset=utf-8']],
 ['/play.mjs',['play.mjs','text/javascript; charset=utf-8']],
 ['/confirm-click.mjs',['confirm-click.mjs','text/javascript; charset=utf-8']],
 ['/world-renderer.mjs',['world-editor-renderer.mjs','text/javascript; charset=utf-8']],
 ['/world-realm.mjs',['world-realm.mjs','text/javascript; charset=utf-8']],
 ['/world-visual.mjs',['../src/client/world-visual.mjs','text/javascript; charset=utf-8']],
 ['/world-forms.mjs',['world-forms.mjs','text/javascript; charset=utf-8']],
 ['/world-encounter-geometry.mjs',['../src/battle/world-encounter-geometry.mjs','text/javascript; charset=utf-8']],
 ['/asset-upload.mjs',['../src/client/asset-upload.mjs','text/javascript; charset=utf-8']],
 ['/play.css',['play.css','text/css; charset=utf-8']],
 ['/engine-login.css',['engine-login.css','text/css; charset=utf-8']],
 ['/engine-roster.css',['engine-roster.css','text/css; charset=utf-8']],
 ['/engine-atlas.css',['engine-atlas.css','text/css; charset=utf-8']],
 ['/engine-training.css',['engine-training.css','text/css; charset=utf-8']],
 ['/legacy-runtime.css',['legacy-runtime.css','text/css; charset=utf-8']],
 ['/legacy-ui.mjs',['legacy-ui.mjs','text/javascript; charset=utf-8']],
 ['/drag-image.mjs',['drag-image.mjs','text/javascript; charset=utf-8']],
 ['/orb-panel.mjs',['orb-panel.mjs','text/javascript; charset=utf-8']],
 ['/travel-panel.mjs',['travel-panel.mjs','text/javascript; charset=utf-8']],
 ['/world-boss-page.mjs',['world-boss-page.mjs','text/javascript; charset=utf-8']],
 ['/arrival.mjs',['arrival.mjs','text/javascript; charset=utf-8']],
 ['/trader-panel.mjs',['trader-panel.mjs','text/javascript; charset=utf-8']],
 ['/forge-panel.mjs',['forge-panel.mjs','text/javascript; charset=utf-8']],
 ['/hunter-panel.mjs',['hunter-panel.mjs','text/javascript; charset=utf-8']],
 ['/premium-shop.mjs',['premium-shop.mjs','text/javascript; charset=utf-8']],
 ['/cards-panel.mjs',['cards-panel.mjs','text/javascript; charset=utf-8']],
 ['/card-view.mjs',['card-view.mjs','text/javascript; charset=utf-8']],
 ['/card-text.mjs',['card-text.mjs','text/javascript; charset=utf-8']],
 ['/card-abilities.mjs',['../src/cards/abilities.mjs','text/javascript; charset=utf-8']],
 ['/card-table.mjs',['card-table.mjs','text/javascript; charset=utf-8']],
 ['/card-fx.mjs',['card-fx.mjs','text/javascript; charset=utf-8']],
 ['/card-form.mjs',['card-form.mjs','text/javascript; charset=utf-8']],
 ['/fishing-panel.mjs',['fishing-panel.mjs','text/javascript; charset=utf-8']],
 ['/tower-scene.mjs',['tower-scene.mjs','text/javascript; charset=utf-8']],
 ['/manual-tower-view.mjs',['manual-tower-view.mjs','text/javascript; charset=utf-8']],
 ['/power-tower-panel.mjs',['power-tower-panel.mjs','text/javascript; charset=utf-8']],
 ['/power-tower.css',['power-tower.css','text/css; charset=utf-8']],
 ['/character-box.mjs',['character-box.mjs','text/javascript; charset=utf-8']],
 ['/storage-panel.mjs',['storage-panel.mjs','text/javascript; charset=utf-8']],
 ['/form-pool.mjs',['../src/client/form-pool.mjs','text/javascript; charset=utf-8']],
 ['/storage-rules.mjs',['../src/content/storage-rules.mjs','text/javascript; charset=utf-8']],
 ['/marks.mjs',['../src/client/marks.mjs','text/javascript; charset=utf-8']],
 ['/mark-rules.mjs',['../src/content/mark-rules.mjs','text/javascript; charset=utf-8']],
 ['/client/marks.mjs',['../src/client/marks.mjs','text/javascript; charset=utf-8']],
 ['/mark-panel.mjs',['mark-panel.mjs','text/javascript; charset=utf-8']],
 ['/elder-kai-panel.mjs',['elder-kai-panel.mjs','text/javascript; charset=utf-8']],
 ['/hunter-rules.mjs',['../src/content/hunter-rules.mjs','text/javascript; charset=utf-8']],
 ['/forge-rules.mjs',['../src/content/forge-rules.mjs','text/javascript; charset=utf-8']],
 ['/world-boss-path.mjs',['../src/client/world-boss-path.mjs','text/javascript; charset=utf-8']],
 ['/player-api.mjs',['../src/client/player-api.mjs','text/javascript; charset=utf-8']],
 ['/account.mjs',['account.mjs','text/javascript; charset=utf-8']],
 ['/chat.mjs',['chat.mjs','text/javascript; charset=utf-8']],
 ['/hud.mjs',['hud.mjs','text/javascript; charset=utf-8']],
 ['/wish.mjs',['wish.mjs','text/javascript; charset=utf-8']],
 ['/dragon-balls.mjs',['dragon-balls.mjs','text/javascript; charset=utf-8']],
 ['/rebirth-page.mjs',['rebirth-page.mjs','text/javascript; charset=utf-8']],['/rebirth-tree.mjs',['rebirth-tree.mjs','text/javascript; charset=utf-8']],
 ['/guild-view.mjs',['guild-view.mjs','text/javascript; charset=utf-8']],
 ['/engine-guild.css',['engine-guild.css','text/css; charset=utf-8']],
 ['/cards.css',['cards.css','text/css; charset=utf-8']],
 ['/card-table.css',['card-table.css','text/css; charset=utf-8']],
 ['/regulamin',['regulamin.html','text/html; charset=utf-8']],
 ['/prywatnosc',['prywatnosc.html','text/html; charset=utf-8']],
 ['/story-battle-view.mjs',['../src/client/story-battle-view.mjs','text/javascript; charset=utf-8']],
 ['/combat-placement.mjs',['../src/client/combat-placement.mjs','text/javascript; charset=utf-8']],
 ['/technique-art.mjs',['../src/client/technique-art.mjs','text/javascript; charset=utf-8']],
 ['/ascension-picker.mjs',['ascension-picker.mjs','text/javascript; charset=utf-8']],
 ['/movement-input.mjs',['../src/client/movement-input.mjs','text/javascript; charset=utf-8']],
 ['/quest-goal.mjs',['../src/client/quest-goal.mjs','text/javascript; charset=utf-8']],
 ['/inventory-view.mjs',['../src/client/inventory-view.mjs','text/javascript; charset=utf-8']],
 ['/loot-receipt.mjs',['../src/client/loot-receipt.mjs','text/javascript; charset=utf-8']],
 ['/activity-clock.mjs',['../src/client/activity-clock.mjs','text/javascript; charset=utf-8']],
 ['/tower-dialog.mjs',['../src/client/tower-dialog.mjs','text/javascript; charset=utf-8']],
 ['/tower-session.mjs',['../src/client/tower-session.mjs','text/javascript; charset=utf-8']],
 ['/tower-physics.mjs',['../src/battle/tower-climb.mjs','text/javascript; charset=utf-8']],
 ['/kaio-dialog.mjs',['../src/client/kaio-dialog.mjs','text/javascript; charset=utf-8']],
 ['/battle/kaio-game.mjs',['../src/battle/kaio-game.mjs','text/javascript; charset=utf-8']]
]);
const smithAssets=new Map([
 ['/item-categories.mjs',['../src/client/item-categories.mjs','text/javascript; charset=utf-8']],
 ['/damage-crit.svg',['../public/damage-crit.svg','image/svg+xml']],
 ['/damage-tech.svg',['../public/damage-tech.svg','image/svg+xml']],
 ['/damage-tcrit.svg',['../public/damage-tcrit.svg','image/svg+xml']],
 ['/damage-hurt.svg',['../public/damage-hurt.svg','image/svg+xml']],
 ['/damage-numbers.mjs',['../src/client/damage-numbers.mjs','text/javascript; charset=utf-8']],
 ['/display-number.mjs',['../src/client/display-number.mjs','text/javascript; charset=utf-8']],
 ['/bonus-labels.mjs',['../src/client/bonus-labels.mjs','text/javascript; charset=utf-8']],
 ['/smith',['smith.html','text/html; charset=utf-8']],
 ['/smith.mjs',['smith.mjs','text/javascript; charset=utf-8']],
 ['/smith-legacy.css',['smith-legacy.css','text/css; charset=utf-8']]
]);
const worldLabAssets=new Map([
 ['/world-lab',['../public/world-lab.html','text/html; charset=utf-8']],
 ['/world-lab.mjs',['../public/world-lab.mjs','text/javascript; charset=utf-8']],
 ['/world-lab/session.mjs',['./client/world-session.mjs','text/javascript; charset=utf-8']],
 ['/world-lab/adapter.mjs',['./client/world-ui-adapter.mjs','text/javascript; charset=utf-8']]
]);
const worldLiveLabAssets=new Map([
 ['/world-live-lab',['../public/world-live-lab.html','text/html; charset=utf-8']],
 ['/world-live-lab.mjs',['../public/world-live-lab.mjs','text/javascript; charset=utf-8']],
 ['/confirm-click.mjs',['../public/confirm-click.mjs','text/javascript; charset=utf-8']],
 ['/world-lab/api.mjs',['./client/world-api.mjs','text/javascript; charset=utf-8']],
 ['/world-lab/tower-session.mjs',['./client/tower-session.mjs','text/javascript; charset=utf-8']],
 ['/world-lab/tower-physics.mjs',['./battle/tower-climb.mjs','text/javascript; charset=utf-8']],
 ['/world-lab/map-pickup-session.mjs',['./client/map-pickup-session.mjs','text/javascript; charset=utf-8']],
 ['/world-lab/tower-dialog.mjs',['./client/tower-dialog.mjs','text/javascript; charset=utf-8']]
]);
const worldEditorAssets=new Map([
 ['/dist/domain/own.js',['../dist/domain/own.js','text/javascript; charset=utf-8']],
 ['/progression.js',['../dist/domain/progression.js','text/javascript; charset=utf-8']],
 ['/content-studio',['../public/content-studio.html','text/html; charset=utf-8']],
 ['/content-studio.mjs',['../public/content-studio.mjs','text/javascript; charset=utf-8']],
 ['/race-labels.mjs',['../public/race-labels.mjs','text/javascript; charset=utf-8']],
 ['/creator-tools.mjs',['../public/creator-tools.mjs','text/javascript; charset=utf-8']],
 ['/confirm-click.mjs',['../public/confirm-click.mjs','text/javascript; charset=utf-8']],
 ['/creator-shell.mjs',['../public/creator-shell.mjs','text/javascript; charset=utf-8']],
 ['/creator-save.mjs',['../public/creator-save.mjs','text/javascript; charset=utf-8']],
 ['/creator-gallery.mjs',['../public/creator-gallery.mjs','text/javascript; charset=utf-8']],
 ['/creator-multi.mjs',['../public/creator-multi.mjs','text/javascript; charset=utf-8']],
 ['/creator-sections.mjs',['../public/creator-sections.mjs','text/javascript; charset=utf-8']],
 ['/creator-medals.mjs',['../public/creator-medals.mjs','text/javascript; charset=utf-8']],
 ['/creator-particles.mjs',['../public/creator-particles.mjs','text/javascript; charset=utf-8']],
 ['/creator-techniques.mjs',['../public/creator-techniques.mjs','text/javascript; charset=utf-8']],
 ['/technique-levels.mjs',['../src/client/technique-levels.mjs','text/javascript; charset=utf-8']],
 ['/technique-effects.mjs',['../src/client/technique-effects.mjs','text/javascript; charset=utf-8']],
 ['/technique-form.mjs',['../src/client/technique-form.mjs','text/javascript; charset=utf-8']],
 ['/technique-upgrade-rules.mjs',['../src/character/technique-upgrade-rules.mjs','text/javascript; charset=utf-8']],
 ['/technique-art.mjs',['../src/client/technique-art.mjs','text/javascript; charset=utf-8']],
 ['/set-panel.mjs',['../public/set-panel.mjs','text/javascript; charset=utf-8']],
 ['/item-sets.mjs',['../src/client/item-sets.mjs','text/javascript; charset=utf-8']],
 ['/boss-panel.mjs',['../public/boss-panel.mjs','text/javascript; charset=utf-8']],
 ['/world-boss-rules.mjs',['../src/content/world-boss-rules.mjs','text/javascript; charset=utf-8']],
 ['/item-status.mjs',['../public/item-status.mjs','text/javascript; charset=utf-8']],
 ['/zeni-pack-form.mjs',['../public/zeni-pack-form.mjs','text/javascript; charset=utf-8']],
 ['/shop-form.mjs',['../public/shop-form.mjs','text/javascript; charset=utf-8']],
 ['/forge-form.mjs',['../public/forge-form.mjs','text/javascript; charset=utf-8']],
 ['/hunter-form.mjs',['../public/hunter-form.mjs','text/javascript; charset=utf-8']],
 ['/storage-form.mjs',['../public/storage-form.mjs','text/javascript; charset=utf-8']],
 ['/mark-form.mjs',['../public/mark-form.mjs','text/javascript; charset=utf-8']],
 ['/chest-form.mjs',['../public/chest-form.mjs','text/javascript; charset=utf-8']],
 ['/knowledge-panel.mjs',['../public/knowledge-panel.mjs','text/javascript; charset=utf-8']],
 ['/knowledge-form.mjs',['../public/knowledge-form.mjs','text/javascript; charset=utf-8']],
 ['/knowledge-rules.mjs',['../src/content/knowledge-rules.mjs','text/javascript; charset=utf-8']],
 ['/knowledge-bonuses.mjs',['../src/content/knowledge-bonuses.mjs','text/javascript; charset=utf-8']],
 ['/knowledge.css',['../public/knowledge.css','text/css; charset=utf-8']],
 ['/shop-rules.mjs',['../src/content/shop-rules.mjs','text/javascript; charset=utf-8']],
 ['/travel-order-form.mjs',['../public/travel-order-form.mjs','text/javascript; charset=utf-8']],
 ['/json-form.mjs',['../public/json-form.mjs','text/javascript; charset=utf-8']],
 ['/world-walk.mjs',['../public/world-walk.mjs','text/javascript; charset=utf-8']],
 ['/world-redraw.mjs',['../public/world-redraw.mjs','text/javascript; charset=utf-8']],
 ['/world-movement.mjs',['../src/battle/world-movement.mjs','text/javascript; charset=utf-8']],
 ['/creator',['../public/content-studio.html','text/html; charset=utf-8']],
 ['/world-visual.mjs',['../src/client/world-visual.mjs','text/javascript; charset=utf-8']],
 ['/world-renderer.mjs',['../public/world-editor-renderer.mjs','text/javascript; charset=utf-8']],
 ['/world-realm.mjs',['../public/world-realm.mjs','text/javascript; charset=utf-8']],
 ['/world-editor-lab',['../public/world-editor-lab.html','text/html; charset=utf-8']],
 ['/world-editor-renderer.mjs',['../public/world-editor-renderer.mjs','text/javascript; charset=utf-8']],
 ['/world-editor-terrain.mjs',['../public/world-editor-terrain.mjs','text/javascript; charset=utf-8']],
 ['/world-editor-canvas.mjs',['../public/world-editor-canvas.mjs','text/javascript; charset=utf-8']],
 ['/world-map-markers.mjs',['../src/battle/world-map-markers.mjs','text/javascript; charset=utf-8']],
 ['/world-map-ids.mjs',['../src/battle/world-map-ids.mjs','text/javascript; charset=utf-8']],
 ['/world-map-graph.mjs',['../public/world-map-graph.mjs','text/javascript; charset=utf-8']],
 ['/world-editor-lab.mjs',['../public/world-editor-lab.mjs','text/javascript; charset=utf-8']],
 ['/world-editor-content.mjs',['../public/world-editor-content.mjs','text/javascript; charset=utf-8']],
 ['/world-editor-npcs.mjs',['../public/world-editor-npcs.mjs','text/javascript; charset=utf-8']],
 ['/world-editor-extra.mjs',['../public/world-editor-extra.mjs','text/javascript; charset=utf-8']],
 ['/legacy-quest-spots.mjs',['../src/content/legacy-quest-spots.mjs','text/javascript; charset=utf-8']]
]);
export function makeServer({pool,worldLab=false,worldTestAdapters=null,worldRuntimeAdapters=null,worldEditorInitial=null,online=false,adminEditors=false,trustProxy=false,onInternalError=null,mailer=null,registrationOpen=true,legal={},payments={}}={}) {
 const service=pool?new AuthService(pool,{mailer}):null;
 const auth=service?authHandler(service,{registrationOpen,clientIp:req=>requestClientIp(req,trustProxy),onError:error=>console.error('Account mail failed:',error.message)}):null;
 const characters=service?characterHandler(service,new CharacterService(pool)):null;
 const avatars=service?avatarHandler(service,pool):null;
 const upgrades=service?upgradeHandler(service,pool):null;
 const inventory=service?inventoryHandler(service,pool):null;
 const combatStats=service?combatStatsHandler(service,pool):null;
 const guild=service?guildHandler(service,pool):null;
 const mail=service?mailHandler(service,pool):null;
 const friends=service?friendsHandler(service,pool):null;
 const titles=service?titlesHandler(service,pool):null;
 const rename=service?renameHandler(service,pool):null;
 const chat=service?chatHandler(service,pool):null;
 const moderation=service?moderationHandler(service,pool):null;
 const staffTitle=service?staffTitleHandler(service,pool):null;
 const guildWars=service?guildWarsHandler(service,pool):null;
 const pvpMap=service?pvpMapHandler(service,pool):null;
 const guildArt=service?guildArtHandler(service,pool):null;
 const gmCharacterTools=service?gmCharacterToolsHandler(service,pool):null;
 // Profil pokazuje nazwę także mapy bez zatwierdzonej geometrii, więc inspectMap, nie loadMap.
 const ranking=service?rankingHandler(service,pool,{loadMap:async(c,id)=>await /** @type {any} */(worldAdapters)?.inspectMap?.(c,id)??null}):null;
 const market=service?marketHandler(service,pool):null;
 const cards=service?cardsHandler(service,pool):null;
 const cardPlay=service?cardPlayHandler(service,pool):null;
 const arena=service?arenaHandler(service,pool):null;
 const tournament=service?tournamentHandler(service,pool):null;
 const knowledge=service?knowledgeHandler(service,pool,{loadMaps:async()=>await /** @type {any} */(worldAdapters)?.loadMaps?.()??[]}):null;
 const skills=service?skillsHandler(service,pool):null;
 const plans=service?planHandler(service,pool):null;
 // Laboratory assets remain isolated; runtime gameplay requires trusted server adapters.
 const testWorld=worldLab&&service&&worldTestAdapters;
 const worldAdapters=service&&(worldRuntimeAdapters||testWorld);
 const editor=(worldLab||adminEditors)&&service&&worldEditorInitial?worldEditorHandler(service,new WorldEditorRepository(pool),{initialSnapshot:worldEditorInitial,publication:new WorldEditorPublication(pool)}):null;
 const mapSummary=m=>({id:m.id,name:m.name,sizeX:m.sizeX,sizeY:m.sizeY,spawn:m.spawn??null,portals:m.portals??[],art:m.art??null,npc:(m.npc??[]).map(n=>({id:n.id??n.npcId??null,label:n.label??n.name??'',x:n.x,y:n.y,questId:n.questId??null}))});
 const studio=editor?contentStudioHandler(service,new ContentStudioRepository(pool),{publication:new StudioPublication(pool),loadWorldDraft:async()=>{
  const repository=new WorldEditorRepository(pool),row=await repository.current();
  if(!row)return null;
  const {rows:[head]}=await pool.query('SELECT publication_id FROM world_editor_publication_head WHERE singleton=true');
  return {revisionId:row.id,expectedPublicationId:head?.publication_id??null,snapshot:row.snapshot,maps:row.snapshot.maps.map(mapSummary)};
 },loadItemArt:async()=>{
  const root=new URL('../../assets/items/',import.meta.url);
  return (await readdir(root,{withFileTypes:true})).filter(e=>e.isFile()&&/^[A-Za-z0-9_.-]+\.(png|webp|jpe?g|gif)$/i.test(e.name)).map(e=>'assets/items/'+e.name).sort();
 },loadMaps:async(c=pool)=>{
  const row=await readActiveWorldPublication(c);
  const snapshot=row?.snapshot??await worldEditorInitial();
  return snapshot.maps.map(mapSummary);
 }}):null;
 const customAssets=editor?customAssetHandler(service,pool):null;
 const readCustomAsset=customAssetReader(pool);
 const dragonService=service?new DragonBallService(pool,{loadMaps:worldAdapters?.loadMaps,loadMap:worldAdapters?.loadMap}):null;
 const dragonBalls=dragonService?dragonBallHandler(service,dragonService):null;
 const quests=worldAdapters?questHandler(service,new QuestService(pool,{loadMap:worldAdapters.loadMap,dragonBalls:worldAdapters.loadMaps?dragonService:null})):null;
 const travel=worldAdapters?.loadMaps?travelHandler(service,new TravelService(pool,{loadMaps:worldAdapters.loadMaps,mapNames:worldAdapters.mapNames,loadMap:worldAdapters.loadMap})):null;
 const shop=worldAdapters?.loadMap?shopHandler(service,new ShopService(pool,{loadMap:worldAdapters.loadMap})):null;
 const forge=worldAdapters?.loadMap?forgeHandler(service,new ForgeService(pool,{loadMap:worldAdapters.loadMap})):null;
 const hunterService=worldAdapters?.loadMap?new HunterService(pool,{loadMap:worldAdapters.loadMap}):null;
 const hunter=hunterService?hunterHandler(service,hunterService):null;
 const hunterStatus=hunterService?hunterStatusHandler(service,hunterService):null;
 const storage=worldAdapters?.loadMap?storageHandler(service,new StorageService(pool,{loadMap:worldAdapters.loadMap})):null;
 const capsule=service?capsuleHandler(service,new CapsuleService(pool)):null;
 const markTrader=worldAdapters?.loadMap?markTraderHandler(service,new MarkTraderService(pool,{loadMap:worldAdapters.loadMap})):null;
 const elderKai=worldAdapters?elderKaiHandler(service,new ElderKaiService(pool,worldAdapters)):null;
 const premium=service?premiumHandler(service,new PremiumShopService(pool)):null;
 const stripe=/** @type {{env?:any,fetchImpl?:any}} */(payments);
 const zeniPayments=service?paymentHandler(service,new ZeniPaymentService(pool,{settings:stripeSettings(stripe.env),fetchImpl:stripe.fetchImpl})):null;
 const fishing=service?fishingHandler(service,new FishingService(pool,{loadMap:worldAdapters?.loadMap})):null;
 const powerTower=service?powerTowerHandler(service,new PowerTowerService(pool)):null;
 const techniques=service?techniqueHandler(service,pool):null;
 const combatLayouts=service?combatLayoutHandler(service,pool):null;
 // These character services do not require world geometry adapters.
 const daily=service?dailyHandler(service,new DailyActivityService(pool)):null;
 const training=service?trainingHandler(service,new TrainingService(pool)):null;
 const rebirth=service?rebirthHandler(service,new RebirthService(pool)):null;
 const spirit=service?spiritHandler(service,new SpiritService(pool)):null;
 // Read-only owned battle recovery is independent of map adapters.
 const worldSettings=service?worldSettingsHandler(service,pool):null;
 const worldStatus=service?worldStatusHandler(service,pool):null;
 const worldCommands=worldAdapters?worldCommandHandler(service,createGuardedWorldService(pool,{loadMap:worldAdapters.loadMap}),pool):null;
 const worldMap=worldAdapters?.inspectMap?worldMapHandler(service,pool,worldAdapters.inspectMap,worldAdapters.movement?.loadMovementRules?worldAdapters.movement:null):null;
 const bossCatalog=worldAdapters?.loadMaps?{loadMaps:worldAdapters.loadMaps,loadGeometry:worldAdapters.movement.loadGeometry}:null;
 const worldBosses=bossCatalog?worldBossHandler(service,pool,bossCatalog):null;
 const groupBosses=bossCatalog?groupBossHandler(service,pool,bossCatalog):null;
 const presence=worldAdapters?worldPresenceHandler(service,pool,{cacheMs:500,worldBosses:bossCatalog?()=>advanceWorldBosses(pool,bossCatalog):null,groupBosses:bossCatalog?()=>groupBossesOnMaps(pool):null}):null;
 const worldPosition=worldAdapters?worldPositionHandler(service,createPositionService(pool,worldAdapters.movement,worldAdapters.portals)):null;
 // Caddy trzyma połączenia do silnika otwarte; domyślne 5 s po stronie Node zamykało je w trakcie użycia (zerwania, ponowne łączenie).
 // Czas energii KI ubywa tylko przy grze: każde zapytanie o własną postać to sygnał, liczony najwyżej co 30 s.
 const kiTicks=new Map();
 // Spis i ilustracje kart zdradzają listę kart, więc przy wyłączonym systemie ich nie ma. Stan czytamy najwyżej co 5 s.
 // Trzymamy obietnicę, nie wynik: równoległe żądania grafik czekają na jeden odczyt.
 let cardArt={at:-Infinity,on:Promise.resolve(false)};
 const cardsOn=()=>{
  if(Date.now()-cardArt.at>=5000)cardArt={at:Date.now(),on:publishedCardRules(pool).then(r=>r?.enabled===true,()=>false)};
  return cardArt.on;
 };
 const tickKi=async(req,path)=>{
  const characterId=/^\/api\/v1\/characters\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\/|$)/i.exec(path)?.[1];
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization??'')?.[1];
  if(!pool||!characterId||!token)return;
  const key=characterId+token,now=Date.now();
  if(now-(kiTicks.get(key)??0)<30000)return;
  if(kiTicks.size>10000)kiTicks.clear();
  kiTicks.set(key,now);
  try{await tickKiEnergy(pool,characterId,sessionHash(token),now);}catch(error){try{onInternalError?.(error,{method:req.method});}catch{}}
 };
 return createServer({requestTimeout:15000,headersTimeout:10000,keepAliveTimeout:65000},async(req,res)=>{
  let result;
  try{
   const url=new URL(req.url??'/','http://localhost'),path=url.pathname;
   if(service&&req.method==='GET'&&/^\/(?:engine-art|world-editor-art)\/custom\/[a-f0-9]{64}\.png$/.test(path)){
    const asset=await readCustomAsset(path.split('/').at(-1).slice(0,-4));
    if(!asset){res.writeHead(404,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({error:'asset_not_found'}));return;}
    res.writeHead(200,{'Content-Type':'image/png','Content-Length':asset.length,'X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=31536000, immutable'});res.end(asset);return;
   }
   const avatarSha=service&&req.method==='GET'?/^\/avatars\/([a-f0-9]{64})\.png$/.exec(path)?.[1]:null;
   if(avatarSha){
    const avatar=await readAvatar(pool,avatarSha);
    if(!avatar){res.writeHead(404,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({error:'asset_not_found'}));return;}
    res.writeHead(200,{'Content-Type':'image/png','Content-Length':avatar.length,'X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=31536000, immutable'});res.end(avatar);return;
   }
   // Grafiki gildii (logo, tło, grafika gildyjna) po sumie kontrolnej, jak avatary.
   const guildArtSha=service&&req.method==='GET'?/^\/guild-art\/([a-f0-9]{64})\.png$/.exec(path)?.[1]:null;
   if(guildArtSha){
    const image=await readGuildImage(pool,guildArtSha);
    if(!image){res.writeHead(404,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({error:'asset_not_found'}));return;}
    res.writeHead(200,{'Content-Type':'image/png','Content-Length':image.length,'X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=31536000, immutable'});res.end(image);return;
   }
   if(service&&req.method==='GET'&&path.startsWith('/engine-art/')){
    const relative=path.slice('/engine-art/'.length);
    const allowed=new Set(['ui/tower/sky.webp','ui/tower/shaft.webp','ui/tower/guards.webp','ui/login-background.png','races/saiyan.webp','races/ziemianin.webp','races/demon-mrozu.webp','races/nameczanin.webp','races/majin.webp','player/goku-walk.png','player/ziemianin-walk.png','player/nameczanin-walk.png','player/demon-mrozu-walk.png','player/majin-walk.png','maps/laguna-mapa.png','maps/wyspa-genialnego-zolwia.png','maps/dziki-las.png','maps/gora-krola-lasu.png','maps/stadion-1.png','maps/las-wysokiej-wiezy.png','maps/jezioro-pod-gorami.png','maps/miasto-pod-gorami.png','maps/las-centralny.png','npc/wedrowiec-npc.png','npc/opiekun-laguny.png','npc/krillin-npc.png','npc/roshi-npc.png','npc/bulma-npc.png','npc/drwal.png','npc/rybak.png','npc/zagubiona-kobieta.png','npc/lesny-wojownik-boss.png','npc/posterunek-czerwonej-wstegi.png','maps/portal-uniwersalny.png','ui/hud-night.webp','ui/rail-dojo.webp','ui/attr-4.webp','ui/gold.png','ui/dragon-coin.png','ui/zeni.png','ui/dojo-controls/planner-frame-clean.webp','ui/spiritual/spiritual-focus-art.png','ui/trening-dojo.webp','ui/dojo-controls/reward.webp','ui/dojo-controls/action.webp','ui/dojo-controls/status.webp','ui/dojo-controls/training.png','ui/dojo-controls/planner-frame.webp','ui/dojo-controls/calendar.webp','ui/dojo-controls/clock.webp','ui/dojo-controls/reward-bars.webp','ui/dojo-controls/chosen-frame.webp','ui/attr-0.webp','ui/attr-1.webp','ui/attr-2.webp','ui/attr-3.webp',
     'ui/dojo-controls/active.webp',
     'ui/pvm/jezioro-noca.webp',
     'ui/dojo-controls/battle.png',
     'ui/dojo-controls/guild.png',
     'ui/dojo-controls/hero.png',
     'ui/dojo-controls/inventory-bag.svg',
     'ui/dojo-controls/map.png',
     'ui/dojo-controls/nav.webp',
     'ui/filigran-5.png','ui/filigran-5-tall.png',
     'ui/medal-aura-4.png','ui/medal-aura-5.png',
     ...Array.from({length:5},(_,i)=>[`ui/filigran-${i}.png`,`ui/filigran-${i}-tall.png`]).flat(),
     'ui/dojo-controls/quests.png',
     'ui/equipment-stage-v3.webp',
     'ui/fast-travel/dolina-sosen.webp',
     'ui/fast-travel/mapa-przejsc.webp',
     'ui/guild/guild-world.webp',
     'ui/quick-slots/chmurka.png',
     'ui/quick-slots/kaioken.png',
     'ui/quick-slots/ssj.png',
     'ui/guild/inset-rim.png',
     'ui/guild/orbital-guild-banner.webp',
     'ui/guild/panel-heading.webp',
     'ui/guild/panel-rim.png',
     'ui/guild/planet-badge.png',
     'ui/guild/deposit/deposit-vault.webp','ui/guild/deposit/exp-badge.svg','ui/guild/deposit/icon-bank.svg','ui/guild/deposit/icon-deposit.svg',
     'ui/planets/ziemia.webp','ui/planets/vegeta.webp','ui/planets/namek.webp','ui/planets/mrozny-przyladek.webp','ui/planets/demoniczny-krag.webp',
     'ui/guild/tabs/icon-deposit.svg',
     'ui/guild/tabs/icon-economy.svg',
     'ui/guild/tabs/icon-group.svg',
     'ui/guild/tabs/icon-home.svg',
     'ui/guild/tabs/icon-invites.svg',
     'ui/guild/tabs/icon-members.svg',
     'ui/guild/tabs/icon-notes.svg',
     'ui/guild/tabs/icon-settings.svg',
     'ui/guild/tabs/icon-war.svg',
     'ui/guild/tabs/plate-active.png',
     'ui/guild/tabs/plate-metal.png',
     'ui/mapa/gory.webp',
     'ui/mapa/jaskinia.webp',
     'ui/forge/forge-laboratory.webp',
     'ui/forge/forge-capsule.webp',
     'ui/forge/quality-hammer.webp',
     'ui/forge/button-craft-premium.svg',
     'ui/forge/button-quality-premium.svg',
     'ui/upgrade/astral-capsule-premium.webp',
     'ui/upgrade/upgrade-laboratory.webp',
     'ui/upgrade/astral-capsule.svg',
     'ui/upgrade/icon-chance.svg',
     'ui/upgrade/icon-cost.svg',
     'ui/upgrade/icon-materials.svg',
     'ui/upgrade/icon-parameters.svg',
     'ui/mapa/ornament.webp',
     'ui/mapa/pejzaz.webp',
     ...['kaioken','ssj','ssj2','ssj3','ssj4','ssjb','ssjb-kaioken','ultra-instinct','ultra-ego','frost1','frost2','frost3','frost4','frost5','potential','mystic','beast'].map(id=>'techniques/form-'+id+'.jpg'),
     'ui/profile-gold-silhouette.webp',
     'ui/realm-valley.webp'
    ]);
    if((worldAdapters&&/^(?:world\/|ui\/map-editor\/)[A-Za-z0-9_./-]+\.(png|webp|jpe?g|gif)$/i.test(relative)&&relative.split('/').every(p=>/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(p)))||allowed.has(relative)||/^ui\/kaio\/[a-z-]+\.(?:png|webp)$/.test(relative)||/^forms\/(?:body-[a-z0-9]+|aura-[a-z0-9]+-(?:tyl|przod))\.png$/.test(relative)||(/^cards\/(?:[a-z0-9-]+\.webp|manifest\.json)$/.test(relative)&&await cardsOn())||/^ui\/moby\/[a-z0-9-]+\.webp$/.test(relative)||/^ui\/rebirth\/[a-z0-9-]+\.webp$/.test(relative)||/^ui\/wieza\/(?:tlo|przeciwnicy|animacje|hud)\/[a-z0-9-]+\.png$/.test(relative)||/^techniques\/[a-z0-9][a-z0-9_.-]*_[1-5]\.png$/.test(relative)||/^skills\/(medytacja|trening|ogluszenie|kowalstwo|mistrz|ki|kowalstwo2|postawa|bron|uderzenie|wszystko|pogromca|krwawe)\.png$/.test(relative)||/^items\/[A-Za-z0-9_.-]+\.(png|webp|jpe?g|gif)$/i.test(relative)){
     try{
      const root=await realpath(fileURLToPath(new URL('../../assets/',import.meta.url)));
      // Ikony przedmiotów kart: grafika spoza gita zastępuje zaślepkę z repo na tym samym adresie.
      const icon=cardItemIds.find(id=>relative==='items/'+id+'.png');
      const own=icon&&await cardsOn()?await realpath(resolve(root,'cards/'+icon+'.webp')).catch(()=>null):null;
      const target=own??await realpath(resolve(root,relative));if(!target.startsWith(root+sep))throw Error('outside assets');
      const headers={'Content-Type':({'.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.svg':'image/svg+xml','.json':'application/json'})[extname(own??relative).toLowerCase()],'X-Content-Type-Options':'nosniff'};await sendFile(req,res,await preferWebp(req,target,headers),headers,ART_CACHE);return;
     }catch{}
    }
    res.writeHead(404,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'asset_not_found'}));return;
   }
   if(editor&&req.method==='GET'&&path.startsWith('/world-editor-art/')){
    const relative=path.slice('/world-editor-art/'.length);
    const types={'.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif'};
    const type=types[extname(relative).toLowerCase()];
    if(type&&!/^cards\//i.test(relative)&&relative.split('/').every(p=>/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(p))){
     try{
      const root=await realpath(fileURLToPath(new URL('../../assets/',import.meta.url)));
      const target=await realpath(resolve(root,relative));
      if(!target.startsWith(root+sep))throw Error('outside assets');
      const artHeaders={'Content-Type':type,'X-Content-Type-Options':'nosniff'};await sendFile(req,res,await preferWebp(req,target,artHeaders),artHeaders,ART_CACHE);return;
     }catch{}
    }
    res.writeHead(404,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({error:'asset_not_found'}));return;
   }
   const labAsset=(editor?worldEditorAssets.get(path):null)??(testWorld?worldLiveLabAssets.get(path):null)??(worldLab?worldLabAssets.get(path):null);
   const asset=labAsset??smithAssets.get(path)??(service?playerAssets.get(path):null);
   if(asset&&req.method==='GET'){
    const [file,type]=asset;
    const legalPage=path==='/regulamin'||path==='/prywatnosc';
    let body=null;
    if(labAsset){body=await readFile(new URL(file,import.meta.url));if(legalPage)body=fillLegal(body.toString('utf8'),legal);}
    const headers={'Content-Type':type,'X-Content-Type-Options':'nosniff',
     'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors "+(service&&['/smith','/world-editor-lab'].includes(path)&&url.searchParams.get('embedded')==='1'?"'self'":"'none'")+"; form-action 'none'"};
    if(labAsset){res.writeHead(200,{...headers,'Cache-Control':'no-store'});res.end(body);}
    else await sendFile(req,res,fileURLToPath(new URL('../public/'+file,import.meta.url)),headers,'no-cache',legalPage?b=>fillLegal(b.toString('utf8'),legal):null);
    return;
   }
   if(path==='/'&&service&&req.method==='GET'){
    res.writeHead(302,{'Location':'/play','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end();return;
   }
   if(path==='/api/v1/runtime'){
    if(req.method!=='GET')result={status:405,body:{error:'method_not_allowed'},headers:{Allow:'GET'}};
    else {
     const ready=await databaseReady(pool)&&(!online||await onlineWorldReady(pool));
     const handlers={accounts:auth,characters,inventory,stats:combatStats,skills,techniques,training,daily,spirit,smith:upgrades,plans,guild,mail,market,cards,ranking,arena,tournament,knowledge,worldMap,worldPosition,worldBattle:worldCommands,worldPresence:presence,quests,contentStudio:studio,customAssets,worldEditor:editor};
     result={status:200,body:{databaseReady:ready,mode:online?'online':worldLab?'lab':worldRuntimeAdapters?'staging':'core',modules:Object.fromEntries(Object.entries(handlers).map(([name,handler])=>[name,handler?(ready?'enabled':'database_not_ready'):'disabled']))}};
    }
   }else if(path==='/api/v1/ready'&&req.method==='GET'){
    result=await databaseReady(pool)&&(!online||await onlineWorldReady(pool))?{status:200,body:{status:'ready'}}:{status:503,body:{status:'not_ready'}};
   }else result=await tickKi(req,path)??(auth?await auth(req,path):null)??(premium?await premium(req,path):null)??(zeniPayments?await zeniPayments(req,path):null)??(fishing?await fishing(req,path):null)??(worldBosses?await worldBosses(req,path):null)??(groupBosses?await groupBosses(req,path):null)??(powerTower?await powerTower(req,path):null)??(rebirth?await rebirth(req,path):null)??(characters?await characters(req,path):null)??(avatars?await avatars(req,path):null)??(guild?await guild(req,path):null)??(mail?await mail(req,path):null)??(friends?await friends(req,path):null)??(titles?await titles(req,path):null)??(rename?await rename(req,path):null)??(chat?await chat(req,path):null)??(moderation?await moderation(req,path):null)??(staffTitle?await staffTitle(req,path):null)??(guildWars?await guildWars(req,path):null)??(pvpMap?await pvpMap(req,path):null)??(dragonBalls?await dragonBalls(req,path):null)??(guildArt?await guildArt(req,path):null)??(gmCharacterTools?await gmCharacterTools(req,path):null)??(ranking?await ranking(req,path):null)??(market?await market(req,path):null)??(cards?await cards(req,path):null)??(cardPlay?await cardPlay(req,path):null)??(arena?await arena(req,path):null)??(tournament?await tournament(req,path):null)??(knowledge?await knowledge(req,path):null)??(skills?await skills(req,path):null)??(combatStats?await combatStats(req,path):null)??(inventory?await inventory(req,path):null)??(plans?await plans(req,path):null)??(upgrades?await upgrades(req,path):null)??(worldSettings?await worldSettings(req,path):null)??(worldStatus?await worldStatus(req,path):null)??(worldCommands?await worldCommands(req,path):null)??(worldPosition?await worldPosition(req,path):null)??(presence?await presence(req,path):null)??(worldMap?await worldMap(req,path):null)??(editor?await editor(req,path):null)??(quests?await quests(req,path):null)??(travel?await travel(req,path):null)??(shop?await shop(req,path):null)??(forge?await forge(req,path):null)??(hunter?await hunter(req,path):null)??(hunterStatus?await hunterStatus(req,path):null)??(storage?await storage(req,path):null)??(capsule?await capsule(req,path):null)??(elderKai?await elderKai(req,path):null)??(markTrader?await markTrader(req,path):null)??(spirit?await spirit(req,path):null)??(techniques?await techniques(req,path):null)??(combatLayouts?await combatLayouts(req,path):null)??(daily?await daily(req,path):null)??(training?await training(req,path):null)??(studio?await studio(req,path):null)??(customAssets?await customAssets(req,path):null)??route(req.method??'',path);
  }catch(error){
   // Optional trusted diagnostic hook; never expose internal errors to clients.
   // Blokady z bazy (migracja 187): postać łowi albo cel ataku łowi.
   if(['fishing_active','fishing_target'].includes(error.message))result={status:409,body:{error:error.message}};
   else{
    try{onInternalError?.(error,{method:req.method});}catch{}
    result={status:500,body:{error:'internal_error'}};
   }
  }
  res.writeHead(result.status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...result.headers});
  res.end(JSON.stringify(result.body));
 });
}
// Wątek pada tylko przy błędzie programu; wtedy kończymy cały proces, a Docker go uruchomi od nowa.
function startWorldBattleThread(){
 const worker=new Worker(new URL('./battle/world-worker-thread.mjs',import.meta.url));
 let stopping=false;
 worker.on('error',error=>console.error('World battle thread failed',error.message));
 const done=new Promise(resolve=>worker.once('exit',()=>{if(!stopping)process.exit(1);resolve();}));
 return ()=>{stopping=true;worker.postMessage('stop');return done;};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const port=Number(process.env.PORT??'3000');
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid PORT');
 const pool=process.env.DATABASE_URL||process.env.PGHOST?new pg.Pool({
  connectionString:process.env.DATABASE_URL,max:Number(process.env.DBO_DB_POOL)||10,connectionTimeoutMillis:3000,statement_timeout:5000
 }):undefined;
 pool?.on('error',()=>console.error('Database pool error'));
 if(pool)prepareStatements(pool);
 const {host,worldLab,online,adminEditors,trustProxy,privateTest}=readRuntimeOptions(process.env);
 let worldRuntimeAdapters=null,worldEditorInitial=null;
 if(process.env.DBO_WORLD_RUNTIME==='staging'||worldLab||online){
  if((!online&&!privateTest)||!pool||!await databaseReady(pool))throw Error('World runtime requires authorized binding, database and all migrations');
  if(online&&!await onlineWorldReady(pool))throw Error('Online startup requires approved starter world; prepare in private staging first');
  const runtime=await createWorldRuntime(pool);
  worldRuntimeAdapters=runtime.adapters;
  if(worldLab||adminEditors)worldEditorInitial=runtime.initialSnapshot;
 }
 const server=makeServer({pool,worldRuntimeAdapters,worldLab,worldEditorInitial,online,adminEditors,trustProxy,mailer:createMailer(process.env,{local:!online&&privateTest}),legal:process.env,payments:{env:process.env},registrationOpen:process.env.DBO_REGISTRATION!=='closed',onInternalError:error=>console.error('Request failed:',error.code??error.name)});
 const sweepBattles=battleSweeper(pool,process.env);
 const cleanup=pool?setInterval(()=>{void sweepBattles().catch(error=>console.error('Battle cleanup failed:',error.code??error.message));void pruneDailyRows(pool).catch(error=>console.error('Daily rows cleanup failed:',error.code??error.message));void pruneOrbOpponents(pool).catch(error=>console.error('Orb opponents cleanup failed:',error.code??error.message));void pruneSmithAttempts(pool).catch(error=>console.error('Smith history cleanup failed:',error.code??error.message));void pool.query("DELETE FROM chat_messages WHERE created_at<now()-interval '30 days'").catch(()=>console.error('Chat cleanup failed'));void pool.query('DELETE FROM character_mail WHERE expires_at<=now()').catch(()=>console.error('Mail cleanup failed'));void pool.query('DELETE FROM support_mail WHERE expires_at<=now()').catch(()=>console.error('Support mail cleanup failed'));void pool.query('DELETE FROM sessions WHERE expires_at<=now()').catch(()=>console.error('Session cleanup failed'));void pool.query('DELETE FROM account_tokens WHERE expires_at<=now()').catch(()=>console.error('Account link cleanup failed'));},60000):null;
 cleanup?.unref();
 // Wojny gildii kończą się same po godzinie: wynik i nagrodę liczymy co pół minuty (także przy każdym wejściu w zakładkę Wojny).
 const warTimer=pool?setInterval(()=>{void settleGuildWars(pool).catch(()=>console.error('War settlement failed'));void settlePlanetPayout(pool).catch(()=>console.error('Planet payout failed'));},30000):null;
 warTimer?.unref();
 // Partie kart: upływ czasu i nieobecność także wtedy, gdy nikt nie patrzy, oraz nagrody za zakończony tydzień i miesiąc.
 const stopCards=pool?startCardWorker(pool,{onError:error=>console.error('Card games failed',error.message)}):()=>{};
 const stopTournaments=pool?startTournamentWorker(pool,{onError:(error,row)=>console.error('Tournament settlement failed',row?.day??'',row?.category??'',error.message)}):async()=>{};
 const stopWorldBattles=worldRuntimeAdapters?startWorldBattleThread():async()=>{};
 const stopGroupBosses=worldRuntimeAdapters?startGroupBossWorker(pool,{loadMaps:worldRuntimeAdapters.loadMaps,loadGeometry:worldRuntimeAdapters.movement.loadGeometry}):async()=>{};
 server.listen(port,host,()=>console.log('DBOidle API listening on '+host+':'+port));
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(async()=>{if(cleanup)clearInterval(cleanup);if(warTimer)clearInterval(warTimer);stopCards();await stopTournaments();await stopGroupBosses();await stopWorldBattles();await pool?.end();}));
}
