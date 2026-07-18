// Construccion de cuerpos escalables segun la energia disponible.
// BODYPART_COST -> WORK:100, CARRY:50, MOVE:50 (constantes globales del juego).

function bodyCost(body){
    return body.reduce((sum, part) => sum + BODYPART_COST[part], 0);
}

// Repite un patron de partes tantas veces como permita el presupuesto.
// maxParts limita el tamaño total del cuerpo (el juego permite 50 como maximo).
function repeat(pattern, budget, maxParts){
    var patternCost = pattern.reduce((s, p) => s + BODYPART_COST[p], 0);
    var reps = Math.floor(budget / patternCost);
    var maxReps = Math.floor((maxParts || 50) / pattern.length);
    reps = Math.min(reps, maxReps);
    var body = [];
    for(var i = 0; i < reps; i++){ body = body.concat(pattern); }
    return body;
}

var bodyLib = {

    cost: bodyCost,

    // Trabajador polivalente: harvester (arranque), upgrader, builder, repairer.
    worker: function(budget){
        return repeat([WORK, CARRY, MOVE], budget, 24);
    },

    // Porteador: 1 CARRY por 1 MOVE -> se mueve a plena velocidad en llano
    // aunque todavia no haya carreteras.
    hauler: function(budget){
        return repeat([CARRY, MOVE], budget, 30);
    },

    // Minero estatico: hasta 5 WORK (optimo para vaciar una fuente) + 1 CARRY + MOVE.
    // Se garantiza siempre al menos 1 MOVE para que pueda desplazarse.
    miner: function(budget){
        if(budget < 200){ return []; }                       // ni el minero minimo (W,C,M)
        var work = Math.min(5, Math.floor((budget - 100) / 100));
        if(work < 1){ work = 1; }
        while(work > 1 && (work * 100 + 100) > budget){ work--; }   // 100 = CARRY + 1 MOVE
        var move = Math.max(1, Math.ceil(work / 2));
        while(move > 1 && (work * 100 + 50 + move * 50) > budget){ move--; }
        var body = [];
        for(var i = 0; i < work; i++){ body.push(WORK); }
        body.push(CARRY);
        for(var j = 0; j < move; j++){ body.push(MOVE); }
        return body;
    },

    // --- Roles remotos (punto 6) ---

    // Reservador: hasta 2 CLAIM (mantiene la reserva) con MOVE 1:1.
    // CLAIM(600) + MOVE(50) = 650 por pareja.
    reserver: function(budget){
        var claims = Math.min(2, Math.floor(budget / 650));
        if(claims < 1){ return []; }
        var body = [];
        for(var i = 0; i < claims; i++){ body.push(CLAIM); }
        for(var j = 0; j < claims; j++){ body.push(MOVE); }
        return body;
    },

    // Minero remoto: WORK + MOVE 1:1 (viaja lejos, a menudo sin carreteras).
    // Sin CARRY: mina y suelta la energia en el suelo para el porteador remoto.
    remoteMiner: function(budget){
        return repeat([WORK, MOVE], budget, 12);   // hasta 6 WORK / 6 MOVE
    },

    // Porteador remoto: CARRY + MOVE 1:1 (plena velocidad en llano) y grande.
    remoteHauler: function(budget){
        return repeat([CARRY, MOVE], budget, 40);
    },

    // Defensor: RANGED_ATTACK + MOVE 1:1 -> movilidad total para hostigar (punto 7)
    defender: function(budget){
        return repeat([RANGED_ATTACK, MOVE], budget, 20);
    },

    // Explorador: 1 MOVE, barato y rapido (punto 14)
    scout: function(){
        return [MOVE];
    }
};

module.exports = bodyLib;
