// Clasificacion de estructuras de una sala, memoizada por tick (util.cache).
// Distingue los contenedores "de fuente" (donde minan/recogen) de los "de
// controlador" (de donde beben los upgraders), y localiza los links.

var Cache = require('util.cache');

function allStructures(room){
    return Cache.once('structs_' + room.name, function(){
        return room.find(FIND_STRUCTURES);
    });
}

var S = {

    sources: function(room){
        return Cache.once('sources_' + room.name, function(){
            return room.find(FIND_SOURCES);
        });
    },

    // Contenedores pegados a una fuente (radio 2): de aqui recogen los porteadores
    sourceContainers: function(room){
        return Cache.once('srcCont_' + room.name, function(){
            var srcs = S.sources(room);
            return allStructures(room).filter(s =>
                s.structureType === STRUCTURE_CONTAINER &&
                srcs.some(src => src.pos.inRangeTo(s.pos, 2)));
        });
    },

    // Contenedor o link junto al controlador (radio 3): de aqui beben los upgraders.
    // Se prefiere el link (mas eficiente) si existe.
    controllerSupply: function(room){
        return Cache.once('ctrlSupply_' + room.name, function(){
            if(!room.controller){ return null; }
            var near = allStructures(room).filter(s =>
                (s.structureType === STRUCTURE_CONTAINER || s.structureType === STRUCTURE_LINK) &&
                room.controller.pos.inRangeTo(s.pos, 3));
            var link = near.find(s => s.structureType === STRUCTURE_LINK);
            return link || near[0] || null;
        });
    },

    links: function(room){
        return Cache.once('links_' + room.name, function(){
            return allStructures(room).filter(s =>
                s.structureType === STRUCTURE_LINK && s.my);
        });
    },

    // spawn / extension / torre que necesitan energia (NO se memoiza: el store
    // cambia segun repartimos dentro del tick)
    fillTargets: function(room){
        return room.find(FIND_MY_STRUCTURES, {
            filter: s => (s.structureType === STRUCTURE_SPAWN ||
                          s.structureType === STRUCTURE_EXTENSION ||
                          s.structureType === STRUCTURE_TOWER) &&
                         s.store.getFreeCapacity(RESOURCE_ENERGY) > 0
        });
    }
};

module.exports = S;
