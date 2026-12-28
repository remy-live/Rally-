/* Bernay (Eure), un extrait d'OpenStreetMap relevé le 28 décembre 2026. © les contributeurs d'OpenStreetMap, licence ODbL. */
const n = (id, lat, lon, tags) => ({ type: 'node', id, lat, lon, tags }), w = (id, lat, lon, tags) => ({ type: 'way', id, center: { lat, lon }, tags });
export const BERNAY = [
  n(1681738652, 49.0892505, 0.5981486, { amenity: 'place_of_worship', heritage: '3', name: 'Abbaye Notre-Dame de Bernay', religion: 'christian', wikidata: 'Q1394288', wikipedia: 'fr:Église abbatiale de Notre-Dame de Bernay' }),
  n(1681904847, 49.0872635, 0.5931947, { amenity: 'fountain' }),
  n(1847432228, 49.0915667, 0.5984499, { amenity: 'marketplace', name: 'Place Sainte-Croix', opening_hours: 'Sa 08:00-12:00' }),
  n(1847458283, 49.0895863, 0.5973126, { artwork_type: 'statue', material: 'stone', name: 'Jacques Daviel', tourism: 'artwork' }),
  n(1848184518, 49.0891836, 0.5988163, { name: 'Musée des beaux-arts de Bernay', tourism: 'museum', wikidata: 'Q1027402', wikipedia: 'fr:Musée des beaux-arts de Bernay' }),
  n(4913230306, 49.090987, 0.5938374, { heritage: '3', historic: 'building', name: 'Maison à pans de bois', start_date: 'C16', wikidata: 'Q22950243', wikipedia: 'fr:Maison à pans de bois' }),
  n(5685624132, 49.092824, 0.5939874, { historic: 'wayside_cross', name: 'Patrum Erecta Fide' }),
  n(7985392215, 49.0893995, 0.5978979, { amenity: 'townhall', name: 'Hôtel de Ville' }),
  n(8809124648, 49.0943469, 0.6002761, { amenity: 'place_of_worship', denomination: 'evangelical', name: 'Le Cep', religion: 'christian' }),
  n(9514384034, 49.092721, 0.5971602, { tourism: 'viewpoint' }),
  n(12810868818, 49.0865767, 0.597977, { amenity: 'cinema', name: 'Cinéma Multi Rex' }),
  n(12811979717, 49.0872287, 0.5955563, { historic: 'memorial', inscription: 'À la mémoire des agents des chemins de fer morts pour la France', memorial: 'war_memorial', name: 'Stèle commémorative des agents S.N.C.F.' }),
  n(12812387594, 49.0886792, 0.5988287, { heritage: '3', historic: 'memorial', inscription: 'Aux morts Aux combattants - L\'arrondissement de Bernay -MCMXIV MCMXVIII', memorial: 'war_memorial', name: 'Monument aux morts de l\'arrondissement' }),
  n(12812503470, 49.0909338, 0.5993974, { historic: 'memorial', inscription: 'Ici a été abattu le 16 mai 1944 Roger Jean Houard F.T.P.F. âgé de 25 ans victime des collaborateurs nazis, Mort pour la France', memorial: 'plaque', name: 'Plaque commémorative Jean HOUARD', war_memorial: 'yes' }),
  n(13112801398, 49.0905675, 0.5977372, { artist_name: 'Gunter Demnig', historic: 'memorial', inscription: 'Ici habitait|Ferdinand Félix|Lévy|né 1892|caché|rescapé', memorial: 'stolperstein', name: 'Ferdinand Félix Lévy', start_date: '2024-04-08' }),
  w(186529173, 49.089162, 0.595703, { building: 'yes', heritage: '3', historic: 'building', start_date: 'C16', wikidata: 'Q22950240' }),
  w(186529755, 49.0878225, 0.5932095, { building: 'yes', heritage: '3', historic: 'manor', name: 'Hôtel de la Gabelle', start_date: '1750', wikidata: 'Q22950238' }),
  w(186530013, 49.0911725, 0.599066, { amenity: 'place_of_worship', building: 'church', denomination: 'catholic', heritage: '3', name: 'Église Sainte-Croix', religion: 'christian', start_date: 'C15', wikidata: 'Q22343107', wikipedia: 'fr:Église Sainte-Croix de Bernay' }),
  w(186530099, 49.08943, 0.59989, { amenity: 'library', building: 'yes', name: 'Centre culturel multimédia' }),
  w(230833892, 49.089479, 0.5983985, { amenity: 'place_of_worship', building: 'church', heritage: '3', name: 'Abbatiale', religion: 'christian', wikidata: 'Q1394288' }),
];
