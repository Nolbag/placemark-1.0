import Boom from "@hapi/boom";
import { db } from "../models/db.js";
import { IdSpec, ImageQuerySpec, TrailSpec, TrailSpecPlus, TrailArraySpec } from "../models/joi-schemas.js";
import { validationError } from "./logger.js";
import { imageStore } from "../models/image-store.js";

export const trailApi = {
  find: {
    auth: {
      strategy: "jwt",
    },
    handler: async function (request, h) {
      try {
        return await db.trailStore.getAllTrails();
      } catch (err) {
        return Boom.serverUnavailable("Database Error");
      }
    },
    tags: ["api"],
    description: "Get all trails",
    notes: "Returns all trails",
    response: { schema: TrailArraySpec, failAction: validationError },
  },

  findOne: {
    auth: {
      strategy: "jwt",
    },
    handler: async function (request) {
      try {
        const trail = await db.trailStore.getTrailById(request.params.id);

        if (!trail) {
          return Boom.notFound("No trail with this id");
        }

        return trail;
      } catch (err) {
        return Boom.serverUnavailable("No trail with this id");
      }
    },
    tags: ["api"],
    description: "Find a trail",
    notes: "Returns one trail",
    validate: {
      params: { id: IdSpec },
      failAction: validationError,
    },
    response: { schema: TrailSpecPlus, failAction: validationError },
  },

  create: {
    auth: {
      strategy: "jwt",
    },
    handler: async function (request, h) {
      try {
        const trail = await db.trailStore.addTrail(request.payload);

        if (trail) {
          return h.response(trail).code(201);
        }

        return Boom.badImplementation("Error creating trail");
      } catch (err) {
        return Boom.serverUnavailable("Database Error");
      }
    },
    tags: ["api"],
    description: "Create a trail",
    notes: "Returns the newly created trail",
    validate: {
      payload: TrailSpec,
      failAction: validationError,
    },
    response: { schema: TrailSpecPlus, failAction: validationError },
  },

  update: {
    auth: {
      strategy: "jwt",
    },
    handler: async function (request) {
      try {
        const trail = await db.trailStore.getTrailById(request.params.id);

        if (!trail) {
          return Boom.notFound("No trail with this id");
        }

        await db.trailStore.updateTrail(trail, request.payload);
        return db.trailStore.getTrailById(request.params.id);
      } catch (err) {
        return Boom.serverUnavailable("Database Error");
      }
    },
    tags: ["api"],
    description: "Update a trail",
    notes: "Returns the updated trail",
    validate: {
      params: { id: IdSpec },
      payload: TrailSpec,
      failAction: validationError,
    },
    response: { schema: TrailSpecPlus, failAction: validationError },
  },

  deleteAll: {
    auth: {
      strategy: "jwt",
    },
    handler: async function (request, h) {
      try {
        await db.trailStore.deleteAllTrails();
        return h.response().code(204);
      } catch (err) {
        return Boom.serverUnavailable("Database Error");
      }
    },
    tags: ["api"],
    description: "Delete all trails",
  },

  deleteOne: {
    auth: {
      strategy: "jwt",
    },
    handler: async function (request, h) {
      try {
        const trail = await db.trailStore.getTrailById(request.params.id);

        if (!trail) {
          return Boom.notFound("No trail with this id");
        }

        await db.trailStore.deleteTrail(trail._id);
        return h.response().code(204);
      } catch (err) {
        return Boom.serverUnavailable("No trail with this id");
      }
    },
    tags: ["api"],
    description: "Delete a trail",
    validate: {
      params: { id: IdSpec },
      failAction: validationError,
    },
  },
  uploadImage: {
    auth: {
      strategy: "jwt",
    },
    handler: async function (request) {
      try {
        const trail = await db.trailStore.getTrailById(request.params.id);

        if (!trail) {
          return Boom.notFound("No trail with this id");
        }

        const imagefile = request.payload?.imagefile;

        if (!imagefile || imagefile.length === 0) {
          return Boom.badRequest("An image is required");
        }

        const image = await imageStore.uploadImage(imagefile);

        await db.trailStore.updateTrail(trail, {
          ...trail,
          img: [...(trail.img ?? []), image],
        });

        return db.trailStore.getTrailById(request.params.id);
      } catch (err) {
        return Boom.serverUnavailable("Image upload failed");
      }
    },
    tags: ["api"],
    description: "Upload a trail image",
    validate: {
      params: { id: IdSpec },
      failAction: validationError,
    },
    payload: {
      multipart: true,
      output: "data",
      maxBytes: 209715200,
      parse: true,
    },
    response: { schema: TrailSpecPlus, failAction: validationError },
  },

  deleteImage: {
    auth: {
      strategy: "jwt",
    },
    handler: async function (request, h) {
      try {
        const trail = await db.trailStore.getTrailById(request.params.id);

        if (!trail) {
          return Boom.notFound("No trail with this id");
        }

        const image = (trail.img ?? []).find((item) => item.publicId === request.query.publicId);

        if (!image) {
          return Boom.notFound("No image with this id");
        }

        await imageStore.deleteImage(image.publicId);

        await db.trailStore.updateTrail(trail, {
          ...trail,
          img: trail.img.filter((item) => item.publicId !== image.publicId),
        });

        return h.response().code(204);
      } catch (err) {
        return Boom.serverUnavailable("Image deletion failed");
      }
    },
    tags: ["api"],
    description: "Delete a trail image",
    validate: {
      params: { id: IdSpec },
      query: ImageQuerySpec,
      failAction: validationError,
    },
  },
};
