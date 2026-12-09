import { DataTypes } from 'sequelize'

export function createTranscriptionModel(sequelize) {
  return sequelize.define(
    'Transcription',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: {
          notEmpty: { msg: 'Title is required.' },
          notBlank(value) {
            if (typeof value === 'string' && value.trim() === '') {
              throw new Error('Title is required.')
            }
          },
        },
      },
      transcriptText: {
        type: DataTypes.TEXT,
        field: 'transcript_text',
        allowNull: false,
        validate: {
          notEmpty: { msg: 'Transcript text is required.' },
          notBlank(value) {
            if (typeof value === 'string' && value.trim() === '') {
              throw new Error('Transcript text is required.')
            }
          },
        },
      },
      language: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      duration: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        validate: {
          min: { args: [0], msg: 'Duration cannot be negative.' },
          isInt: { msg: 'Duration must be a whole number.' },
        },
      },
    },
    {
      tableName: 'transcriptions',
      timestamps: true,
    },
  )
}
