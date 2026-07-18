// Sistema de logistica / tareas (punto 9). En vez de que cada porteador tenga su
// prioridad de reparto "a fuego", aqui se calculan los destinos que necesitan
// energia, ordenados por prioridad y distancia, y se reserva por tick la energia
// ya comprometida por otros porteadores (asi no se amontonan todos en la misma
// extension). Es la base de un sistema de trabajos, aplicada a la logistica.

var Cache = require('util.cache');
var S = require('util.structures');

// Prioridad de entrega (menor = mas urgente)
function priority(s){
    if(s.structureType === STRUCTURE_SPAWN || s.structureType === STRUCTURE_EXTENSION){ return 0; }
    if(s.structureType === STRUCTURE_TOWER){ return 1; }
    if(s.structureType === STRUCTURE_CONTAINER){ return 2; }   // contenedor del controlador
    if(s.structureType === STRUCTURE_STORAGE){ return 3; }
    return 4;
}

var logistics = {

    // Energia ya comprometida este tick por id de estructura
    claimed: function(){
        return Cache.once('logi_claimed', function(){ return {}; });
    },

    // Mejor destino de entrega para un porteador (reservando su carga). null si nada.
    pickDelivery: function(creep){
        var room = creep.room;
        var claimed = this.claimed();

        var options = S.fillTargets(room).slice();
        var supply = S.controllerSupply(room);
        if(supply && supply.structureType === STRUCTURE_CONTAINER){ options.push(supply); }
        if(room.storage){ options.push(room.storage); }

        var viable = options.filter(s =>
            (s.store.getFreeCapacity(RESOURCE_ENERGY) - (claimed[s.id] || 0)) > 0);
        if(!viable.length){ return null; }

        viable.sort((a, b) => {
            var d = priority(a) - priority(b);
            return d !== 0 ? d : creep.pos.getRangeTo(a) - creep.pos.getRangeTo(b);
        });

        var target = viable[0];
        claimed[target.id] = (claimed[target.id] || 0) + creep.store[RESOURCE_ENERGY];
        return target;
    }
};

module.exports = logistics;
