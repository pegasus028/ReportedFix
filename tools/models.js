/* One model answer for every scene × role × keyword. Run: node tools/models.js (checks coverage + the rule-based fallback). */
module.exports = {
 S1:{rep:{submerged:'Riverside House Submerged for Three Weeks',devastated:'Wooden Homes Devastated by Weeks of Floodwater',prolonged:'Village Homes Ruined by Prolonged Flooding'},
     fix:{mitigate:'To mitigate future damage, the owner had the house raised on taller posts.',relief:'The family had relief supplies delivered by boat while the walls dried.',resilient:'The resilient owner had the muddy walls cleaned and repainted.'}},
 S2:{rep:{evacuated:'Two Hundred Villagers Evacuated to School Hall',displaced:'Flood Families Displaced and Housed in Sports Hall',inundated:'School Hall Inundated with Flood Victims'},
     fix:{relief:'The school had relief supplies brought in for every family.','trying times':'In these trying times, the school had hot meals cooked for everyone.',hospitality:'The teachers showed real hospitality and had thicker mattresses delivered.'}},
 S3:{rep:{submerged:'Rice Fields Submerged After Storm',inundated:'Farmland Inundated for a Whole Week',devastated:'Crops Devastated as Fields Stay Under Water'},
     fix:{discharged:'The farmers had the floodwater discharged into the river.',subsided:'The farmers had the water pumped out until the flood subsided.',mitigate:'To mitigate the damage, the farmers had a bigger pump brought in.'}},
 S4:{rep:{devastated:'Rice Harvest Devastated by Floodwater',aftermath:'Crops Destroyed in the Aftermath of the Flood',unprecedented:'Harvest Ruined by Unprecedented Flooding'},
     fix:{relief:'The farmers got relief money sent by the government to buy new seed.',resilient:'The resilient farmers had new rice planted the next month.',mitigate:'To mitigate future losses, the family had the fence rebuilt higher.'}},
 S5:{rep:{inundated:'Village Kitchens Inundated by Floodwater',unprecedented:'Kitchens Flooded After Unprecedented Rain',submerged:'Fridges and Food Submerged in Village Kitchens'},
     fix:{mitigate:'To mitigate future damage, they had the new fridge put on concrete blocks.',relief:'The family had relief food parcels delivered to the house.','trying times':'In these trying times, the neighbours had a new fridge bought for the family.'}},
 S6:{rep:{exacerbated:'Flooding Exacerbated as Riverside Trees Are Cut Down',prolonged:'Riverbank Washed Away After Prolonged Rain',aftermath:'Bare Riverbank Exposed in the Aftermath of Logging'},
     fix:{mitigate:'To mitigate flooding, the village had young trees planted along the bank.',resilient:'The resilient villagers had hundreds of trees planted on the riverbank.',subsided:'Once the water had subsided, the village had new trees planted.'}},
 S7:{rep:{amenities:'Homestay Criticised for Poor Amenities',drawback:'Lack of Hot Water Seen as a Major Drawback',hospitality:'Guests Disappointed by Room Despite Warm Hospitality'},
     fix:{amenities:'The owner had new amenities installed, including a hot shower.',complimentary:'The owner had complimentary fans put in every room.','live up to':'The owner had a hot shower fitted so the room would live up to guests\' expectations.'}},
 S8:{rep:{drawback:'Mosquitoes Named the Biggest Drawback by Guests',complimentary:'Complimentary Breakfast Praised, but Guests Bitten by Mosquitoes',amenities:'Homestay Amenities Criticised After Night of Mosquito Bites'},
     fix:{complimentary:'The owner had complimentary mosquito nets put over every bed.',drawback:'To remove this drawback, the owner had screens fitted on all the windows.',amenities:'The owner had new amenities such as mosquito screens installed.'}},
 S9:{rep:{sarcastic:'Sarcastic Reviews Posted After Dinner Is Ruined by Power Cut',hospitality:'Guests Impressed by Hospitality Despite Power Cut',drawback:'Frequent Power Cuts Seen as a Drawback by Guests'},
     fix:{'live up to':'The owner had a generator installed so dinner would live up to expectations.',hospitality:'To show good hospitality, the owner had a small generator installed.',amenities:'The owner had better amenities added, including a backup generator.'}},
 S10:{rep:{inundated:'Tiny Homestay Inundated with Bookings',ambivalent:'Owner Left Ambivalent as Homestay Is Flooded with Bookings',heritage:'Village Heritage Discovered by Thousands After Viral Video'},
     fix:{hospitality:'To keep up its hospitality, the homestay had two extra rooms built.',etiquette:'The owner had extra staff trained in local etiquette to look after the guests.',eligible:'The owner had a rule made so that only early bookings were eligible for a room.'}}
};
if (require.main === module) {
  global.window = {}; require('../data.js'); const M = module.exports; let bad = 0;
  const src = require('fs').readFileSync(__dirname + '/../index.html', 'utf8');
  const code = src.slice(src.indexOf('const IRR'), src.indexOf('/* ---------- screens'));
  const ruleCheck = new Function(code + '; return ruleCheck;')();
  for (const s of window.SCENES) for (const role of ['rep', 'fix']) for (const w of s[role]) {
    const t = M[s.id] && M[s.id][role] && M[s.id][role][w];
    if (!t) { console.log('MISSING', s.id, role, w); bad++; continue; }
    const r = ruleCheck(role, w, t); if (!r.structure || !r.keyword) { console.log('RULE FAIL', s.id, role, w, JSON.stringify(r), t); bad++; }
  }
  console.log(bad ? bad + ' problems' : 'all 60 combos have a model answer that passes the rule checker');
}
