import { useState, useRef, useEffect } from "react";

const collisionDemo = () => {
  // Canvas properties
  const canvasWidth = 1200;
  const canvasHeight = 800;
  const [currentZoomLevel, setCurrentZoomLevel] = useState(3.0);  
  const zoomScaleFactor = 1.5; // How much zoom is increased/decreased each time
  const canvasRef = useRef(null);
  // Canvas Objects
  const [initialObjects, setInitialObjects] = useState([ // Inital objects that should always exist on the canvas
    {//This is the outer area, things cannot be placed here
      origin: {x: 0, y:0}, 
      vertices: [
        {x: -145, y: -95},
        {x: 145, y: -95},
        {x: 145, y: 95},
        {x: -145, y: 95}
      ]
    }, 
    {// This is the placeable area  
      origin: {x: 0, y:0}, 
      vertices: [
        {x: -110, y: -67.5}, 
        {x: 110, y: -67.5}, 
        {x: 110, y: 67.5}, 
        {x: -110, y: 67.5}
      ]
    },   
  ]);
  const placeableArea = initialObjects[1];
  const [placedObjects, setPlacedObjects] = useState([]);
  // Current objects properties
  const [previewObject, setPreviewObject] = useState({});
  const [vertexCount, setVertexCount] = useState(4);
  const [objectScale, setObjectScale] = useState(1); // Width of key to be placed
  const [angle, setAngle] = useState(0); // Angle (in degrees) of key to place
  const [doPreviewRendering, setDoPreviewRendering] = useState(false);
  const [doSnapping, setDoSnapping] = useState(true);
  const [snappingStrength, setSnappingStrength] = useState(3);
  const [doCollision, setDoCollision] = useState(true);
  // Reused tailwindcss styles
  const inputStyle = "bg-white m-1";
  // Update canvas effect
  useEffect(() => {updateCanvas();}, [
    currentZoomLevel,
    placedObjects,
    objectScale,
    doPreviewRendering,
    previewObject
  ]);

  // Clears the canvas to prepare for rendering
  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvasWidth, canvasHeight);
  }

  // Translates a 2d point from cartesian coordinates to screenspace coordinates
  // Returns a new point in screen space
  const cartesianToScreenspace = ({x, y}) => {
    let new_x = canvasWidth/2 + (x*currentZoomLevel);
    let new_y = canvasHeight/2 - (y*currentZoomLevel);
    return {x: new_x, y: new_y};
  }

  // Translates a 2d point from screenspace coordinates to cartesian coordinates
  // Returns a new point in cartesian space
  const screenspaceToCartesian = ({x, y}) => {
    let new_x = (x - (canvasWidth/2)) / currentZoomLevel;
    let new_y = -(y - (canvasHeight/2)) / currentZoomLevel;
    return {x: new_x, y: new_y}
  }

  // Rotates a point around another point
  // Returns the new rotated point
  const rotatePoint = (origin, to_rotate, rot_angle) => {
    const radians = rot_angle * (Math.PI/180);
    const s = Math.sin(radians);
    const c = Math.cos(radians);
    to_rotate.x = to_rotate.x - origin.x;
    to_rotate.y = to_rotate.y - origin.y;
    const new_x = to_rotate.x * c - to_rotate.y * s;
    const new_y = to_rotate.x * s + to_rotate.y * c;
    const ret_point = {x: new_x + origin.x, y: new_y + origin.y};
    return ret_point;
  }

  // Normalises a vector to a magnitude of 1
  // Returns the normalised vector
  const normaliseVector = ({x, y}) => {
    const magnitude = Math.sqrt(Math.pow(x, 2) + Math.pow(y, 2));
    return {x: x/magnitude, y: y/magnitude};
  }
 
  // Updates the canvas, rendering every object that exists
  const updateCanvas = () => {
    // Setup the canvas
    clearCanvas();
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    context.strokeStyle = 'black';
    // Collect objects to render
    let to_render = initialObjects.slice();
    to_render = to_render.concat(placedObjects);
    if (doPreviewRendering === true) {
      to_render.push(previewObject);
    }
    // Render objects, draw a line between each vertex in the object
    for (const obj of to_render) {
      if (obj.invalid === true) {
        context.strokeStyle = 'red';
      } else {
        context.strokeStyle = 'black';
      }
      const start_vert = cartesianToScreenspace(obj.vertices[0]);
      context.beginPath();
      context.moveTo(start_vert.x, start_vert.y);
      for (const vert of obj.vertices) {
        let translated_vert = cartesianToScreenspace(vert);
        context.lineTo(translated_vert.x, translated_vert.y);
      }
      // Revisit the start to close the shape
      context.lineTo(start_vert.x, start_vert.y);
      context.closePath();
      context.stroke();
    }
  }

  // Increases/decreases the zoom level of the canvas view
  const updateZoomLevel = (e) => {
    let curr_zoom_level = currentZoomLevel;
    if (e.deltaY > 0) {
      curr_zoom_level = curr_zoom_level / (1 * (zoomScaleFactor));
    } else {
      curr_zoom_level = curr_zoom_level / (1 / (zoomScaleFactor));
    }
    setCurrentZoomLevel(curr_zoom_level);
  }

  const calculatePreviewObject = (e) => {
    let canvas_x = e.clientX - e.target.offsetLeft;
    let canvas_y = e.clientY -  e.target.offsetTop;
    let origin = screenspaceToCartesian({x: canvas_x, y: canvas_y});
    let vertices = [];
    let p_vectors = [];
    // Calculate world position, vertices and perpendicular vectors
    // Vector to translate origin by to get vertex points 
    const from_origin =  (19 * objectScale / 2);
    let min_angle = 360/vertexCount;
    console.log(typeof(angle));
    for (let i = 0; i < vertexCount; i++) {
      vertices.push(rotatePoint(origin, {x: origin.x+from_origin, y: origin.y+from_origin}, ((min_angle * (i + 1)) + angle)));
    }
    // Calculate perpendicular vectors for all edges
    // Used for collision and alignment
    for (let i = 0; i < vertices.length; i++) {
      const vert1 = vertices[i];
      const vert2 = vertices[(i + 1) % vertices.length];
      // Swap x and y values, then negate x component to get perp vector
      p_vectors.push(normaliseVector({x: -(vert2.y - vert1.y), y: vert2.x - vert1.x}));
    }
    return {
      origin: origin,
      vertices: vertices,
      p_vectors: p_vectors
    }
  }

  const doPreviewObjectSnapping = (us, them) => {
    let origin = us.origin;
    let vertices = us.vertices;
    let p_vectors = us.p_vectors;
    // Snapping to x/y of the keys origin doesnt work nicely with rotation
    // Instead lets align them to sit on the perpendicular vectors' span
    const origin_vector = {x: origin.x - them.origin.x, y: origin.y - them.origin.y};
    for (let p_vector of them.p_vectors) {
      // Project vector between both keys origins, and project it onto the perpendicular vector
      const numerator = (p_vector.x * origin_vector.x + p_vector.y * origin_vector.y);
      const denominator = Math.pow(Math.sqrt((Math.pow(p_vector.x, 2) + Math.pow(p_vector.y, 2))), 2);
      const lamb = (numerator/denominator);
      // Now, use the projection to get the closest point on the perpendicular line
      const alignment_point = {x: them.origin.x + p_vector.x * lamb, y: them.origin.y + p_vector.y * lamb};
      const distance = Math.sqrt(Math.pow(origin.x - alignment_point.x, 2) + Math.pow(origin.y - alignment_point.y, 2));
      if (distance < snappingStrength) {
        // Now get a vector between the preview's origin and the point on the line and translate the entire key using it
        const translation_vector = {x: origin.x - alignment_point.x, y: origin.y - alignment_point.y};
        origin.x = origin.x - translation_vector.x;
        origin.y = origin.y - translation_vector.y;
        for (let vert of vertices) {
          vert.x -= translation_vector.x;
          vert.y -= translation_vector.y;
        }
      }
    }
    return {
      origin: origin,
      vertices: vertices,
      p_vectors: p_vectors
    }
  }

  const doPreviewObjectCollisionDetection = (us, them, do_resolution = true) => {
    let origin = us.origin;
    let vertices = us.vertices;
    let p_vectors = us.p_vectors;
    // Collision detection using seperating axis theorem
    let key_colliding = true;
    const total_p_vectors = [...them.p_vectors, ...p_vectors];
    let smallest_overlap = Number.MAX_SAFE_INTEGER;
    let smallest_overlap_axis = {x: 0, y: 0};
    let overlap_sign = 1;
    for (const p_vector of total_p_vectors) {
      // Project both shapes onto pvector
      let amin = Number.MAX_SAFE_INTEGER;
      let amax = Number.MIN_SAFE_INTEGER;
      for (const vert of them.vertices) {
        const proj = vert.x * p_vector.x + vert.y * p_vector.y;
        amin = Math.min(proj, amin);
        amax = Math.max(proj, amax);
      }
      let bmin = Number.MAX_SAFE_INTEGER;
      let bmax = Number.MIN_SAFE_INTEGER;
      for (const vert of vertices) {
        const proj = vert.x * p_vector.x + vert.y * p_vector.y;
        bmin = Math.min(proj, bmin);
        bmax = Math.max(proj, bmax);
      }
      // Check if lines overlap and get said overlap
      if (amin <= bmax && amin >= bmin) {
        const overlap = Math.abs(bmax - amin);
        if (overlap < smallest_overlap) {
          overlap_sign = 1;
          smallest_overlap = overlap;
          smallest_overlap_axis = p_vector;
        }
      } else if (bmin <= amax && bmin >= amin) { 
        const overlap = Math.abs(amax - bmin);
        if (overlap < smallest_overlap) {
          overlap_sign = -1;
          smallest_overlap = overlap;
          smallest_overlap_axis = p_vector;
        }
      } else {
        // These shapes cannot be colliding
        key_colliding = false;
        break;
      }
    }
    if (do_resolution) {
      if (key_colliding) {
        smallest_overlap = (smallest_overlap + 0.001) * overlap_sign;
        const translation_vector = {x: smallest_overlap_axis.x * smallest_overlap, y: smallest_overlap_axis.y * smallest_overlap};
        origin.x = origin.x - translation_vector.x;
        origin.y = origin.y - translation_vector.y;
        for (let vert of vertices) {
          vert.x -= translation_vector.x;
          vert.y -= translation_vector.y;
        }
      }
      return {
        origin: origin,
        vertices: vertices,
        p_vectors: p_vectors
      };
    } else {
      return key_colliding;
    }
  }

  const doPreviewObjectBoundsChecking = (us) => {
    let origin = us.origin;
    let vertices = us.vertices;
    let p_vectors = us.p_vectors;
    // Bounds checking
    const x_bound = placeableArea.vertices[0].x;
    const y_bound = placeableArea.vertices[0].y;
    let translation_vector = {x: 0, y: 0};
    let max_x = 0;
    let min_x = 0;
    let max_y = 0;
    let min_y = 0;
    for (let vertex of vertices) {
      if (vertex.x > max_x) {
        max_x = vertex.x;
      }
      if (vertex.x < min_x) {
        min_x = vertex.x;
      }
      if (vertex.y > max_y) {
        max_y = vertex.y;
      }
      if (vertex.y < min_y) {
        min_y = vertex.y;
      }
    }
    if (min_x < x_bound) {
      translation_vector.x = x_bound - min_x;
    } else if (max_x > -x_bound) {
      translation_vector.x = -x_bound - max_x;
    }
    if (min_y < y_bound) {
      translation_vector.y = y_bound - min_y;
    } else if (max_y > -y_bound) {
      translation_vector.y = -y_bound - max_y;
    }
    for (let vertex of vertices) {
      vertex.x += translation_vector.x;
      vertex.y += translation_vector.y;
    }
    return {
      origin: origin,
      vertices: vertices,
      p_vectors: p_vectors
    }
  }

  // Updates the position for the key placement preview
  // Performs snapping and collision detection
  const updatePreviewPosition = (e) => {
    // We only want to recalculate everything if it needs it
    // i.e if we change rotation, or are calculating for the first time
    let preview_object = calculatePreviewObject(e);
    // Do snapping and collision detection
    for (const key of placedObjects) {
      if (doSnapping) {
        preview_object = doPreviewObjectSnapping(preview_object, key);
      }
      if (doCollision) {
        preview_object = doPreviewObjectCollisionDetection(preview_object, key);
      }
    }
    preview_object = doPreviewObjectBoundsChecking(preview_object);
    // Check collision once more without resolution, to see if the placement is valid
    let placement_invalid = false;
    for (const key of placedObjects) {
      placement_invalid = placement_invalid || doPreviewObjectCollisionDetection(preview_object, key, false);
    }
    preview_object.invalid = placement_invalid;
    setPreviewObject(
      preview_object
    );
  }

  // Places a key at the current preview objects position
  const placeObject = () => {
    if (!previewObject.invalid) {
      setPlacedObjects([...placedObjects, previewObject])
    }
  }

  return (
    <>
    <div className="bg-stone-200 w-full min-h-full">
      {/* Overall container */}
      <div 
        className="flex flex-col align-middle justify-center m-auto w-[80%] min-h-full bg-stone-200"
      > 
        {/* Polygon controls */}
        <div className="flex justify-center h-[10%]">
          <label htmlFor="scale">Scale</label>
          <input name="scale" className={inputStyle} type="number" min="1" max="5" step="0.25" value={objectScale} onChange={(e) => {setObjectScale(e.target.value)}}/>
          <label htmlFor="rotation">Rotation</label>
          <input name="rotation" className={inputStyle} type="number" min="0" max="360" step="15" value={angle} onChange={(e) => {setAngle(parseInt(e.target.value))}}/>
          <label htmlFor="vertexCount">Vertex count</label>
          <input name="vertexCount" className={inputStyle} type="number" min="3" max="10" value={vertexCount} onChange={(e) => {setVertexCount(parseInt(e.target.value))}}/>
          <label htmlFor="doSnapping">Enable snapping</label>
          <input name="soSnapping" className={inputStyle} type="checkbox" checked={doSnapping} onChange={(e) => {setDoSnapping(e.target.checked)}}/>
          <label htmlFor="doCollision">Enable collision</label>
          <input name="doCollision" className={inputStyle} type="checkbox" checked={doCollision} onChange={(e) => {setDoCollision(e.target.checked)}}/>
        </div>
        {/* Canvas container */}
        <div>
          <canvas
            className="m-auto"
            ref={canvasRef} 
            height= {"" + canvasHeight}
            width={"" + canvasWidth}
            onWheel={(e) => {updateZoomLevel(e)}}
            onMouseMove={(e) => {updatePreviewPosition(e)}}
            onMouseEnter={(e) => {setDoPreviewRendering(true); updatePreviewPosition(e);}}
            onMouseLeave={() => {setDoPreviewRendering(false)}}
            onMouseDown={() => {placeObject()}}
          >

          </canvas>
        </div>
      </div>
    </div>
    </>
  )
}

export default collisionDemo;