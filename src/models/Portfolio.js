const mongoose = require('mongoose');
const isValidUrl = require('../utils/isValidUrl');

const urlValidator = {
  validator: isValidUrl,
  message: 'Must be a valid URL starting with http:// or https://',
};

const projectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
      maxlength: [120, 'Project title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Project description is required'],
      trim: true,
      maxlength: [2000, 'Project description cannot exceed 2000 characters'],
    },
    technologies: {
      type: [{ type: String, trim: true, maxlength: 40 }],
      default: [],
    },
    githubUrl: { type: String, trim: true, default: '', validate: urlValidator },
    liveUrl: { type: String, trim: true, default: '', validate: urlValidator },
    image: { type: String, trim: true, default: '', validate: urlValidator },
  },
  { _id: true }
);

const experienceSchema = new mongoose.Schema(
  {
    company: {
      type: String,
      required: [true, 'Company is required'],
      trim: true,
      maxlength: [120, 'Company cannot exceed 120 characters'],
    },
    position: {
      type: String,
      required: [true, 'Position is required'],
      trim: true,
      maxlength: [120, 'Position cannot exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2000, 'Experience description cannot exceed 2000 characters'],
    },
    startDate: { type: Date, default: null },
    endDate: {
      type: Date,
      default: null,
      validate: {
        validator(value) {
          if (!value || !this.startDate) return true;
          return value >= this.startDate;
        },
        message: 'End date cannot be earlier than start date',
      },
    },
  },
  { _id: true }
);

const educationSchema = new mongoose.Schema(
  {
    institution: {
      type: String,
      required: [true, 'Institution is required'],
      trim: true,
      maxlength: [160, 'Institution cannot exceed 160 characters'],
    },
    degree: {
      type: String,
      required: [true, 'Degree is required'],
      trim: true,
      maxlength: [120, 'Degree cannot exceed 120 characters'],
    },
    field: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Field of study cannot exceed 120 characters'],
    },
    startDate: { type: Date, default: null },
    endDate: {
      type: Date,
      default: null,
      validate: {
        validator(value) {
          if (!value || !this.startDate) return true;
          return value >= this.startDate;
        },
        message: 'End date cannot be earlier than start date',
      },
    },
  },
  { _id: true }
);

const socialLinksSchema = new mongoose.Schema(
  {
    github: { type: String, trim: true, default: '', validate: urlValidator },
    linkedin: { type: String, trim: true, default: '', validate: urlValidator },
    website: { type: String, trim: true, default: '', validate: urlValidator },
  },
  { _id: false }
);

const portfolioSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A portfolio must belong to a user'],
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Portfolio title is required'],
      trim: true,
      maxlength: [120, 'Portfolio title cannot exceed 120 characters'],
    },
    headline: {
      type: String,
      trim: true,
      default: '',
      maxlength: [160, 'Headline cannot exceed 160 characters'],
    },
    about: {
      type: String,
      trim: true,
      default: '',
      maxlength: [5000, 'About cannot exceed 5000 characters'],
    },
    profileImage: { type: String, trim: true, default: '', validate: urlValidator },
    skills: {
      type: [{ type: String, trim: true, maxlength: 60 }],
      default: [],
    },
    projects: { type: [projectSchema], default: [] },
    experience: { type: [experienceSchema], default: [] },
    education: { type: [educationSchema], default: [] },
    socialLinks: { type: socialLinksSchema, default: () => ({}) },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
    },
    toObject: {
      virtuals: true,
      versionKey: false,
    },
  }
);

module.exports = mongoose.model('Portfolio', portfolioSchema);
