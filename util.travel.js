// Librería de movimiento (punto 10). Añade Creep.prototype.travelTo: un moveTo
// mejorado que reutiliza la ruta, ignora a otros creeps por defecto (rutas mas
// baratas y estables) y detecta atascos: si el creep lleva 3+ ticks sin moverse,
// recalcula la ruta y rodea a los demas. Basta con require('util.travel') una vez
// (en main) para activarlo en todos los creeps.

Creep.prototype.travelTo = function(target, opts){
    opts = opts || {};

    // Deteccion de atasco: contamos ticks en la misma casilla
    var key = this.pos.x + ',' + this.pos.y + ',' + this.room.name;
    var t = this.memory._t;
    if(t && t.p === key){ t.n++; }
    else { this.memory._t = t = {p: key, n: 0}; }
    var stuck = t.n >= 3;

    var options = {};
    options.reusePath = (opts.reusePath !== undefined) ? opts.reusePath : 15;
    options.visualizePathStyle = opts.visualizePathStyle || {stroke: '#ffffff', opacity: 0.2};
    if(opts.range !== undefined){ options.range = opts.range; }
    options.ignoreCreeps = (opts.ignoreCreeps !== undefined) ? opts.ignoreCreeps : true;

    if(stuck){
        // Atascado: recalcular sin cache y rodeando a los demas creeps
        options.reusePath = 0;
        options.ignoreCreeps = false;
    }

    return this.moveTo(target, options);
};
